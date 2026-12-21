import { Types } from "mongoose";
import { sendPushToUser } from "./app-push";
import { audit, type AuditActor } from "./audit";
import { cancelCalBooking } from "./cal-api";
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
        rating?: number | null;
      }[]
    >(),
    Engagement.find({ "sessions.startsAt": range }).select("userId coachId offer sessions").lean<
      {
        _id: Types.ObjectId;
        userId: Types.ObjectId;
        coachId?: Types.ObjectId | null;
        offer: string;
        sessions: { _id: Types.ObjectId; title?: string; startsAt: Date; endsAt?: Date | null; status: string; meetingUrl?: string }[];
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
      kind: "mentor" as const,
      title: b.kickoff ? "Kick-off call" : `${b.minutes}-minute mentor call`,
      people: `${person(b.userId)} with ${person(b.mentorId)}`,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      status: b.status === "cancelled" ? ("cancelled" as const) : b.endsAt < now ? ("done" as const) : ("booked" as const),
      meetingUrl: b.meetingUrl ?? "",
      detail: b.rating ? `Rated ${b.rating} out of 5` : "",
      cancellable: b.status !== "cancelled" && b.startsAt > now,
    })),
    ...engagements.flatMap((e) =>
      e.sessions
        .filter((s) => s.startsAt >= from && s.startsAt < to)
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
    })),
  ];
  return rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Cancels a member's mentor call for them. The call is also cancelled in
 * Cal.com, the credits always come back, and the member gets a push.
 */
export async function cancelMentorBooking(
  admin: NonNullable<AuditActor> & { role: string; isLeadCoach?: boolean | null },
  id: string,
  reason: unknown
) {
  if (!isLeadOrAdmin(admin)) throw new TeamActionError("Only admins and the lead coach can cancel calls.", 403);
  const booking = Types.ObjectId.isValid(id) ? await MentorBooking.findById(id) : null;
  if (!booking) throw new TeamActionError("Call not found.", 404);
  if (booking.status === "cancelled") throw new TeamActionError("This call is already cancelled.", 409);
  if (booking.startsAt.getTime() <= Date.now()) throw new TeamActionError("This call has already started.", 409);

  const why = String(reason ?? "").trim().slice(0, 200);
  if (booking.calBookingUid) await cancelCalBooking(booking.calBookingUid, why || "Cancelled by the Ourtalento team");
  booking.status = "cancelled";
  booking.cancelledAt = new Date();
  booking.creditsRefunded = true;
  await booking.save();

  await sendPushToUser(String(booking.userId), {
    title: "Your mentor call was cancelled",
    body: why ? `${why} Your call credits are back.` : "The team cancelled it. Your call credits are back, so you can book another time.",
    data: { url: "/sessions" },
  });
  const people = await peopleById([booking.userId, booking.mentorId]);
  await audit({
    actor: admin,
    action: "booking.cancel",
    category: "booking",
    severity: "warning",
    summary: `Cancelled ${name(people.get(String(booking.userId)))}'s call with ${name(people.get(String(booking.mentorId)))}${why ? `: ${why}` : ""}`,
    target: { type: "mentor_booking", id: booking._id },
  });
  return booking;
}
