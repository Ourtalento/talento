import { Types } from "mongoose";
import { audit, type AuditActor } from "./audit";
import { BookingError, getHostSlots } from "./booking-slots";
import { bookingCallName, remindBooking } from "./booking-notify";
import { cancelBooking, changeHost, moveBooking, syncProgrammeSession } from "./bookings";
import { lagosDay } from "./lagos-time";
import { AuditLog } from "../models/AuditLog";
import { MentorProfile } from "../models/MentorProfile";
import { isLeadOrAdmin } from "./coaching";
import { TeamActionError } from "./showing-up-admin";
import { CircleEvent } from "../models/CircleEvent";
import { Engagement } from "../models/Engagement";
import { Event } from "../models/Event";
import { MentorBooking } from "../models/MentorBooking";
import { User } from "../models/User";

/**
 * Everything booked, for the admin calendar: mentor calls members booked in
 * the app, coaching calls with consulting clients, Growth Circle live sessions
 * and events.
 */

export const BOOKING_KINDS = ["mentor", "coaching", "live", "event"] as const;
export type BookingKind = (typeof BOOKING_KINDS)[number];

export type CalendarBooking = {
  id: string;
  kind: BookingKind;
  title: string;
  /** Who it is with, e.g. "Ada Obi with Precious Evans". */
  people: string;
  startsAt: string;
  endsAt: string;
  status: "booked" | "cancelled" | "done";
  meetingUrl: string;
  detail: string;
  /** Only mentor calls can be cancelled from the calendar. */
  cancellable: boolean;
  /** A call on our own calendar: opens the booking panel with its actions. */
  manageable: boolean;
};

type Named = { _id: Types.ObjectId; firstName: string; lastName: string; email: string };
const name = (person?: Named) => (person ? `${person.firstName} ${person.lastName}`.trim() || person.email : "Former member");

async function peopleById(ids: unknown[]) {
  const unique = [...new Set(ids.map(String))].filter((id) => Types.ObjectId.isValid(id));
  const people = await User.find({ _id: { $in: unique } }).select("firstName lastName email").lean<Named[]>();
  return new Map(people.map((p) => [String(p._id), p]));
}

/** Bookings that start between `from` and `to`, earliest first. */
export async function calendarBookings(from: Date, to: Date, now = new Date()): Promise<CalendarBooking[]> {
  const range = { $gte: from, $lt: to };
  const [mentorCalls, engagements, live, events] = await Promise.all([
    MentorBooking.find({ startsAt: range }).lean<
      {
        _id: Types.ObjectId;
        userId: Types.ObjectId;
        mentorId: Types.ObjectId;
        minutes: number;
        startsAt: Date;
        endsAt: Date;
        status: string;
        meetingUrl?: string;
        kickoff?: boolean;
        brandDoctorId?: unknown;
        engagementId?: unknown;
        credits?: number;
        outcome?: string | null;
        rating?: number | null;
      }[]
    >(),
    Engagement.find({ "sessions.startsAt": range }).select("userId coachId offer sessions").lean<
      {
        _id: Types.ObjectId;
        userId: Types.ObjectId;
        coachId?: Types.ObjectId | null;
        offer: string;
        sessions: { _id: Types.ObjectId; title?: string; startsAt: Date; endsAt?: Date | null; status: string; meetingUrl?: string; bookingId?: unknown }[];
      }[]
    >(),
    CircleEvent.find({ startsAt: range }).lean<
      {
        _id: Types.ObjectId;
        title: string;
        kind: string;
        startsAt: Date;
        durationMinutes: number;
        joinUrl?: string;
        hostId: Types.ObjectId;
        rsvpUserIds?: unknown[];
        cancelledAt?: Date | null;
      }[]
    >(),
    Event.find({ startsAt: range }).lean<
      {
        _id: Types.ObjectId;
        title: string;
        mode: string;
        venue?: string;
        joinUrl?: string;
        startsAt: Date;
        endsAt: Date;
        priceNgn: number;
        published: boolean;
        cancelledAt?: Date | null;
      }[]
    >(),
  ]);

  const people = await peopleById([
    ...mentorCalls.flatMap((b) => [b.userId, b.mentorId]),
    ...engagements.flatMap((e) => [e.userId, e.coachId].filter(Boolean)),
    ...live.map((e) => e.hostId),
  ]);
  const person = (id: unknown) => name(people.get(String(id)));

  const rows: CalendarBooking[] = [
    ...mentorCalls.map((b) => ({
      id: String(b._id),
      kind: b.engagementId ? ("coaching" as const) : ("mentor" as const),
      title: b.kickoff
        ? "Kick-off call"
        : b.brandDoctorId
          ? "Brand Doctor call"
          : b.engagementId
            ? "Brand Build session"
            : `${b.minutes}-minute mentor call`,
      people: `${person(b.userId)} with ${person(b.mentorId)}`,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      status: b.status === "cancelled" ? ("cancelled" as const) : b.outcome || b.endsAt < now ? ("done" as const) : ("booked" as const),
      meetingUrl: b.meetingUrl ?? "",
      detail: [b.credits ? `${b.credits} credit${b.credits === 1 ? "" : "s"}` : "Free", b.outcome === "no_show" ? "No-show" : "", b.rating ? `Rated ${b.rating} out of 5` : ""]
        .filter(Boolean)
        .join(" · "),
      cancellable: b.status !== "cancelled" && b.startsAt > now,
      manageable: true,
    })),
    ...engagements.flatMap((e) =>
      e.sessions
        // Sessions booked on our own calendar already show as their booking.
        .filter((s) => s.startsAt >= from && s.startsAt < to && !s.bookingId)
        .map((s) => ({
          id: `${String(e._id)}:${String(s._id)}`,
          kind: "coaching" as const,
          title: s.title || (e.offer === "brand_build" ? "Brand Build call" : "Coaching call"),
          people: `${person(e.userId)}${e.coachId ? ` with ${person(e.coachId)}` : ""}`,
          startsAt: s.startsAt.toISOString(),
          endsAt: (s.endsAt ?? new Date(s.startsAt.getTime() + 60 * 60 * 1000)).toISOString(),
          status: s.status === "cancelled" ? ("cancelled" as const) : s.status === "completed" ? ("done" as const) : ("booked" as const),
          meetingUrl: s.meetingUrl ?? "",
          detail: "",
          cancellable: false,
          manageable: false,
        }))
    ),
    ...live.map((e) => ({
      id: String(e._id),
      kind: "live" as const,
      title: e.title,
      people: `Hosted by ${person(e.hostId)}`,
      startsAt: e.startsAt.toISOString(),
      endsAt: new Date(e.startsAt.getTime() + e.durationMinutes * 60 * 1000).toISOString(),
      status: e.cancelledAt ? ("cancelled" as const) : e.startsAt < now ? ("done" as const) : ("booked" as const),
      meetingUrl: e.joinUrl ?? "",
      detail: `${e.rsvpUserIds?.length ?? 0} going`,
      cancellable: false,
      manageable: false,
    })),
    ...events.map((e) => ({
      id: String(e._id),
      kind: "event" as const,
      title: e.title,
      people: e.mode === "online" ? "Online" : e.venue || "In person",
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      status: e.cancelledAt ? ("cancelled" as const) : e.endsAt < now ? ("done" as const) : ("booked" as const),
      meetingUrl: e.joinUrl ?? "",
      detail: `${e.priceNgn ? `₦${e.priceNgn.toLocaleString("en-NG")}` : "Free"}${e.published ? "" : " · not published"}`,
      cancellable: false,
      manageable: false,
    })),
  ];
  return rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

type Actor = NonNullable<AuditActor> & { role: string; isLeadCoach?: boolean | null };

/** Admins and lead coaches manage every call; a host manages the calls booked with them. */
async function manageableBooking(actor: Actor, id: string) {
  const booking = Types.ObjectId.isValid(id) ? await MentorBooking.findById(id) : null;
  if (!booking) throw new TeamActionError("Call not found.", 404);
  if (!isLeadOrAdmin(actor) && String(booking.mentorId) !== String(actor._id)) {
    throw new TeamActionError("Only admins, the lead coach and the call's host can manage it.", 403);
  }
  return booking;
}

/** Everything about one booking for the panel: member, host, call, notes, history and other hosts. */
export async function bookingDetail(actor: Actor, id: string) {
  const booking = await manageableBooking(actor, id);
  const fields = "firstName lastName email phone username";
  const [member, host, history, profiles] = await Promise.all([
    User.findById(booking.userId).select(fields).lean<Named & { phone?: string; username?: string }>(),
    User.findById(booking.mentorId).select(fields).lean<Named>(),
    AuditLog.find({ "target.id": booking._id }).sort({ createdAt: -1 }).limit(20).lean<{ createdAt: Date; summary: string; actorEmail?: string }[]>(),
    isLeadOrAdmin(actor) ? MentorProfile.find({}, { userId: 1 }).lean<{ userId: Types.ObjectId }[]>() : Promise.resolve([]),
  ]);
  const hostPeople = await peopleById(profiles.map((p) => p.userId));
  return {
    id: String(booking._id),
    callName: await bookingCallName(booking.toObject()),
    status: booking.status as string,
    outcome: (booking.outcome as string | null) ?? null,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    minutes: booking.minutes,
    free: !booking.credits,
    credits: booking.credits ?? 0,
    creditsRefunded: Boolean(booking.creditsRefunded),
    notes: booking.notes ?? "",
    cancelReason: booking.cancelReason ?? "",
    meetingUrl: booking.meetingUrl ?? "",
    reminderSentAt: booking.reminderSentAt ? booking.reminderSentAt.toISOString() : null,
    member: { id: String(booking.userId), name: name(member ?? undefined), email: member?.email ?? "", phone: member?.phone ?? "", username: member?.username ?? "" },
    host: { id: String(booking.mentorId), name: name(host ?? undefined) },
    hosts: [...hostPeople.values()].map((p) => ({ id: String(p._id), name: name(p) })),
    canChangeHost: isLeadOrAdmin(actor),
    history: history.map((h) => ({ at: h.createdAt.toISOString(), summary: h.summary, by: h.actorEmail ?? "" })),
  };
}

/** Open times with the booking's host on one Lagos day, for moving it. */
export async function bookingSlots(actor: Actor, id: string, day: string) {
  const booking = await manageableBooking(actor, id);
  const [open] = await getHostSlots(booking.mentorId, booking.minutes, day || lagosDay(), day || lagosDay(), booking._id);
  return open.slots;
}

/**
 * The booking panel's actions: reschedule, cancel (credits always back),
 * change host, mark done or no-show, and send the reminder now. Each one
 * tells the member and lands in the audit log.
 */
export async function manageBooking(actor: Actor, id: string, input: Record<string, unknown>) {
  const booking = await manageableBooking(actor, id);
  const people = await peopleById([booking.userId, booking.mentorId]);
  const who = `${name(people.get(String(booking.userId)))}'s call with ${name(people.get(String(booking.mentorId)))}`;
  const record = (action: string, summary: string, severity: "info" | "warning" = "info") =>
    audit({ actor, action, category: "booking", severity, summary, target: { type: "mentor_booking", id: booking._id } });

  try {
    switch (input.action) {
      case "reschedule": {
        const start = new Date(String(input.start ?? ""));
        await moveBooking(booking, start);
        await record("booking.reschedule", `Moved ${who} to ${start.toISOString()}`);
        break;
      }
      case "cancel": {
        if (booking.startsAt.getTime() <= Date.now()) throw new TeamActionError("This call has already started.", 409);
        const reason = String(input.reason ?? "").trim().slice(0, 300);
        await cancelBooking(booking, isLeadOrAdmin(actor) ? "admin" : "host", { reason: reason || "Cancelled by the Ourtalento team", refund: true });
        await record("booking.cancel", `Cancelled ${who}${reason ? `: ${reason}` : ""}`, "warning");
        break;
      }
      case "host": {
        if (!isLeadOrAdmin(actor)) throw new TeamActionError("Only admins and the lead coach can change the host.", 403);
        const hostId = String(input.hostId ?? "");
        if (!Types.ObjectId.isValid(hostId)) throw new TeamActionError("Choose a host.", 400);
        await changeHost(booking, hostId);
        const next = await peopleById([hostId]);
        await record("booking.host", `Gave ${who} to ${name(next.get(hostId))}`);
        break;
      }
      case "outcome": {
        const outcome = input.outcome === "done" || input.outcome === "no_show" ? input.outcome : null;
        if (booking.status !== "booked") throw new TeamActionError("This call was cancelled.", 409);
        if (outcome && booking.startsAt.getTime() > Date.now()) throw new TeamActionError("Mark it after the call starts.", 409);
        booking.outcome = outcome;
        await booking.save();
        if (booking.engagementId) await syncProgrammeSession(booking);
        await record("booking.outcome", `Marked ${who} as ${outcome === "done" ? "done" : outcome === "no_show" ? "a no-show" : "not marked"}`);
        break;
      }
      case "remind": {
        if (booking.status !== "booked" || booking.startsAt.getTime() <= Date.now()) throw new TeamActionError("Only upcoming calls get reminders.", 409);
        await remindBooking(booking.toObject());
        booking.reminderSentAt = new Date();
        await booking.save();
        await record("booking.remind", `Sent a reminder for ${who}`);
        break;
      }
      default:
        throw new TeamActionError("Unknown action.", 400);
    }
  } catch (error) {
    if (error instanceof BookingError) throw new TeamActionError(error.message, error.status);
    throw error;
  }
  return bookingDetail(actor, id);
}

/** Cancels a member's call for them from the calendar. Credits always come back. */
export async function cancelMentorBooking(admin: Actor, id: string, reason: unknown) {
  if (!isLeadOrAdmin(admin)) throw new TeamActionError("Only admins and the lead coach can cancel calls.", 403);
  await manageBooking(admin, id, { action: "cancel", reason });
  return MentorBooking.findById(id);
}
