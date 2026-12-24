import { Types } from "mongoose";
import { Engagement } from "../models/Engagement";
import { MentorBooking } from "../models/MentorBooking";
import { DEFAULT_HOURS, MentorProfile } from "../models/MentorProfile";
import { User } from "../models/User";
import { addDays, isValidDay } from "./lagos-time";

/**
 * Ourtalento's own calendar: the open times for a call with a host, worked out
 * from their weekly hours (Lagos time), days off, the calls already booked
 * with them, a gap after each call and a minimum notice. Lagos has no daylight
 * saving, so its clock is always UTC+1.
 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const LAGOS_OFFSET = HOUR;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export class BookingError extends Error {
  constructor(message: string, public status = 409) {
    super(message);
  }
}

export type WeeklyHours = { day: number; start: string; end: string }[];
export type HostSetup = {
  availability?: WeeklyHours | null;
  timeOff?: { from: string; to: string }[] | null;
  bufferMinutes?: number | null;
  minNoticeHours?: number | null;
};
export type Busy = { start: number; end: number };
export type DaySlots = { day: string; slots: string[] };

/** "2027-01-04" + "09:30" in Lagos, as a UTC timestamp. */
export function lagosTime(day: string, hhmm: string) {
  const [y, m, d] = day.split("-").map(Number);
  const [h, min] = hhmm.split(":").map(Number);
  return Date.UTC(y, m - 1, d, h, min) - LAGOS_OFFSET;
}

function weekday(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isValidHours(hours: unknown): hours is WeeklyHours {
  return (
    Array.isArray(hours) &&
    hours.every(
      (h) =>
        h &&
        Number.isInteger(h.day) &&
        h.day >= 0 &&
        h.day <= 6 &&
        TIME_RE.test(h.start) &&
        TIME_RE.test(h.end) &&
        h.start < h.end
    )
  );
}

/**
 * Open start times, day by day from `from` to `to` (Lagos days, inclusive).
 * Every day is listed, an empty list meaning nothing is free, so a calendar
 * can grey it out. Starts step every 30 minutes (15 for 15-minute calls).
 */
export function computeSlots(setup: HostSetup, minutes: number, from: string, to: string, busy: Busy[], now = Date.now()): DaySlots[] {
  const hours = setup.availability?.length ? setup.availability : DEFAULT_HOURS;
  const buffer = (setup.bufferMinutes ?? 15) * MINUTE;
  const earliest = now + (setup.minNoticeHours ?? 12) * HOUR;
  const step = Math.min(30, minutes) * MINUTE;
  const length = minutes * MINUTE;
  const days: DaySlots[] = [];

  for (let day = from; day <= to; day = addDays(day, 1)) {
    const slots: string[] = [];
    const off = (setup.timeOff ?? []).some((t) => day >= t.from && day <= t.to);
    if (!off) {
      for (const window of hours.filter((h) => h.day === weekday(day))) {
        const close = lagosTime(day, window.end);
        for (let start = lagosTime(day, window.start); start + length <= close; start += step) {
          if (start < earliest) continue;
          const end = start + length;
          // Keep the host's gap free on both sides of every other call.
          if (busy.some((b) => start < b.end + buffer && end + buffer > b.start)) continue;
          slots.push(new Date(start).toISOString());
        }
      }
    }
    days.push({ day, slots: [...new Set(slots)].sort() });
  }
  return days;
}

/** Calls already holding the host's time between two moments. */
export async function getBusy(hostId: Types.ObjectId | string, from: number, to: number, ignoreBookingId?: unknown) {
  const host = new Types.ObjectId(String(hostId));
  const [bookings, engagements] = await Promise.all([
    MentorBooking.find(
      {
        mentorId: host,
        status: "booked",
        startsAt: { $lt: new Date(to) },
        endsAt: { $gt: new Date(from) },
        ...(ignoreBookingId ? { _id: { $ne: ignoreBookingId } } : {}),
      },
      { startsAt: 1, endsAt: 1 }
    ).lean<{ startsAt: Date; endsAt: Date }[]>(),
    // Programme sessions from before our own calendar (booked on cal.com).
    Engagement.find(
      { coachId: host, sessions: { $elemMatch: { status: "scheduled", bookingId: null, startsAt: { $lt: new Date(to) } } } },
      { sessions: 1 }
    ).lean<{ sessions: { status: string; bookingId?: unknown; startsAt: Date; endsAt?: Date | null }[] }[]>(),
  ]);
  const legacy = engagements.flatMap((e) =>
    e.sessions
      .filter((s) => s.status === "scheduled" && !s.bookingId)
      .map((s) => ({ start: s.startsAt.getTime(), end: (s.endsAt ?? new Date(s.startsAt.getTime() + HOUR)).getTime() }))
  );
  return [...bookings.map((b) => ({ start: b.startsAt.getTime(), end: b.endsAt.getTime() })), ...legacy].filter(
    (b) => b.end > from && b.start < to
  );
}

export async function getHostSetup(hostId: Types.ObjectId | string) {
  return MentorProfile.findOne({ userId: hostId }).lean<
    HostSetup & { meetingUrl?: string; callTypes?: { minutes: number; credits?: number }[]; published?: boolean; isKickoffMentor?: boolean }
  >();
}

/** The host's open times for a call length over a range of Lagos days (at most 62). */
export async function getHostSlots(hostId: Types.ObjectId | string, minutes: number, from: string, to: string, ignoreBookingId?: unknown) {
  if (!isValidDay(from) || !isValidDay(to) || to < from || to > addDays(from, 61)) {
    throw new BookingError("Choose up to two months.", 400);
  }
  const setup = (await getHostSetup(hostId)) ?? {};
  const busy = await getBusy(hostId, lagosTime(from, "00:00") - 4 * HOUR, lagosTime(addDays(to, 1), "00:00") + 4 * HOUR, ignoreBookingId);
  return computeSlots(setup, minutes, from, to, busy);
}

/** Throws unless `startsAt` is still an open time with this host. */
export async function assertSlotOpen(hostId: Types.ObjectId | string, minutes: number, startsAt: Date, ignoreBookingId?: unknown) {
  if (Number.isNaN(startsAt.getTime())) throw new BookingError("Pick a time.", 400);
  const day = new Date(startsAt.getTime() + LAGOS_OFFSET).toISOString().slice(0, 10);
  const [open] = await getHostSlots(hostId, minutes, day, day, ignoreBookingId);
  if (!open.slots.includes(startsAt.toISOString())) {
    throw new BookingError("That time was just taken, or isn’t open any more. Pick another time.");
  }
}

/** Who runs a Brand Build session: the client's coach, else the lead coach, else the kick-off host. */
export async function programmeHost(engagement: { coachId?: unknown }) {
  if (engagement.coachId) return String(engagement.coachId);
  const lead = await User.findOne({ isLeadCoach: true, deletedAt: null }, { _id: 1 }).lean<{ _id: Types.ObjectId }>();
  if (lead) return String(lead._id);
  const kickoff = await MentorProfile.findOne({ isKickoffMentor: true }, { userId: 1 }).lean<{ userId: Types.ObjectId }>();
  return kickoff ? String(kickoff.userId) : null;
}

/** Duplicate key on the one-booking-per-slot index: someone got there first. */
export function isSlotTaken(error: unknown) {
  return (error as { code?: number })?.code === 11000;
}
