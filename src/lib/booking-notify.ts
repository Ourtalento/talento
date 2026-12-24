import { Types } from "mongoose";
import { Engagement } from "../models/Engagement";
import { User } from "../models/User";
import { sendPushToUser } from "./app-push";
import { bookingInvite } from "./ics";
import { sendBookingConfirmedEmail, sendTeamBookingEmail, type BookingEmailEvent } from "./mailer";
import { engagementName } from "./offers";
import { SITE } from "./site";

/**
 * Who hears about a call when it's booked, moved or cancelled: the member,
 * the host, every admin and, for kick-off, Brand Doctor and programme calls,
 * the lead coaches. Each gets an email and a push. Failures are logged and
 * never undo the booking.
 */

export type BookingLike = {
  _id: unknown;
  userId: unknown;
  mentorId: unknown;
  minutes: number;
  credits?: number | null;
  startsAt: Date;
  endsAt: Date;
  meetingUrl?: string | null;
  kickoff?: boolean | null;
  brandDoctorId?: unknown;
  engagementId?: unknown;
  notes?: string | null;
  updatedAt?: Date;
};

type Person = { _id: Types.ObjectId; firstName: string; lastName?: string; email: string; role?: string; isLeadCoach?: boolean };

const LAGOS = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const fullName = (p?: Person | null) => (p ? `${p.firstName} ${p.lastName ?? ""}`.trim() : "");

/** "free kick-off call", "Brand Build session", "30-minute mentor call". */
export async function bookingCallName(booking: BookingLike) {
  if (booking.kickoff) return "free kick-off call";
  if (booking.brandDoctorId) return "free Brand Doctor call";
  if (booking.engagementId) {
    const engagement = await Engagement.findById(booking.engagementId, { offer: 1, sprint: 1 }).lean<{ offer: string; sprint?: boolean }>();
    return engagement ? `${engagementName(engagement)} session` : "programme session";
  }
  return `${booking.minutes}-minute mentor call`;
}

/** The .ics for a booking. The sequence follows each change, so calendars update it in place. */
export function inviteFor(booking: BookingLike, title: string, cancelled = false) {
  return bookingInvite({
    uid: String(booking._id),
    title,
    description: booking.meetingUrl ? `Join: ${booking.meetingUrl}` : "The link will be in the Ourtalento app under Sessions.",
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    url: booking.meetingUrl || undefined,
    cancelled,
    sequence: Math.floor((booking.updatedAt ?? new Date()).getTime() / 1000),
  });
}

export async function notifyBooking(booking: BookingLike, event: Exclude<BookingEmailEvent, "reminder">, options: { reason?: string } = {}) {
  try {
    await send(booking, event, options.reason);
  } catch (error) {
    console.error("Booking notifications failed", error);
  }
}

async function send(booking: BookingLike, event: Exclude<BookingEmailEvent, "reminder">, reason?: string) {
  const teamCall = Boolean(booking.kickoff || booking.brandDoctorId || booking.engagementId);
  const fields = { firstName: 1, lastName: 1, email: 1, role: 1, isLeadCoach: 1 };
  const [member, host, team] = await Promise.all([
    User.findById(booking.userId, fields).lean<Person>(),
    User.findById(booking.mentorId, fields).lean<Person>(),
    User.find(
      { deletedAt: null, suspendedAt: null, $or: [{ role: "admin" }, ...(teamCall ? [{ isLeadCoach: true }] : [])] },
      fields
    ).lean<Person[]>(),
  ]);
  const callName = await bookingCallName(booking);
  const memberName = fullName(member) || "A member";
  const hostName = fullName(host) || "the Ourtalento team";
  const when = LAGOS.format(booking.startsAt);
  const cancelled = event === "cancelled";
  const title = `Ourtalento: ${callName}`;
  const jobs: Promise<unknown>[] = [];

  if (member) {
    jobs.push(
      sendBookingConfirmedEmail({
        email: member.email,
        firstName: member.firstName,
        callName,
        withName: host ? hostName : undefined,
        startsAt: booking.startsAt,
        minutes: booking.minutes,
        meetingUrl: booking.meetingUrl ?? "",
        event,
        reason,
        invite: inviteFor(booking, `${title} with ${hostName}`, cancelled),
      }).catch((error) => console.error("Booking email to member failed", error)),
      sendPushToUser(member._id, {
        title: { booked: "Booking confirmed", moved: "Your call has moved", cancelled: "Call cancelled" }[event],
        body: `Your ${callName}${host ? ` with ${hostName}` : ""} ${cancelled ? "on" : "is on"} ${when}${cancelled ? " was cancelled" : ""}.`,
        data: { url: "/sessions" },
      }).catch((error) => console.error("Booking push to member failed", error))
    );
  }

  // The host, then the rest of the team, once each.
  const seen = new Set<string>([String(booking.userId)]);
  const staff = [...(host ? [host] : []), ...team].filter((p) => {
    const id = String(p._id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  for (const person of staff) {
    const forHost = String(person._id) === String(booking.mentorId);
    const manageUrl = `${SITE.url}/coach/${person.role === "admin" || person.isLeadCoach ? "bookings" : "calls"}?booking=${String(booking._id)}`;
    jobs.push(
      sendTeamBookingEmail({
        email: person.email,
        firstName: person.firstName,
        event,
        memberName,
        memberEmail: member?.email ?? "",
        callName,
        hostName,
        startsAt: booking.startsAt,
        minutes: booking.minutes,
        free: !booking.credits,
        notes: booking.notes ?? "",
        reason,
        manageUrl,
        forHost,
        invite: forHost ? inviteFor(booking, `${title} with ${memberName}`, cancelled) : undefined,
      }).catch((error) => console.error("Booking email to team failed", error)),
      sendPushToUser(person._id, {
        title: { booked: "New booking", moved: "Booking moved", cancelled: "Booking cancelled" }[event],
        body: `${memberName}: ${callName}${forHost ? " with you" : ` with ${hostName}`}, ${when}.`,
        data: { url: "/sessions" },
      }).catch((error) => console.error("Booking push to team failed", error))
    );
  }
  await Promise.all(jobs);
}

/** The morning-of reminder to the member and the host. */
export async function remindBooking(booking: BookingLike) {
  const fields = { firstName: 1, lastName: 1, email: 1 };
  const [member, host] = await Promise.all([
    User.findById(booking.userId, fields).lean<Person>(),
    User.findById(booking.mentorId, fields).lean<Person>(),
  ]);
  const callName = await bookingCallName(booking);
  const time = LAGOS.format(booking.startsAt);
  const jobs: Promise<unknown>[] = [];
  if (member) {
    jobs.push(
      sendBookingConfirmedEmail({
        email: member.email,
        firstName: member.firstName,
        callName,
        withName: fullName(host) || undefined,
        startsAt: booking.startsAt,
        minutes: booking.minutes,
        meetingUrl: booking.meetingUrl ?? "",
        event: "reminder",
      }).catch((error) => console.error("Reminder email failed", error)),
      sendPushToUser(member._id, {
        title: "Your call is today",
        body: `Your ${callName}${host ? ` with ${host.firstName}` : ""} is at ${time}.`,
        data: { url: "/sessions" },
      }).catch((error) => console.error("Reminder push failed", error))
    );
  }
  if (host) {
    jobs.push(
      sendTeamBookingEmail({
        email: host.email,
        firstName: host.firstName,
        event: "reminder",
        memberName: fullName(member) || "A member",
        memberEmail: member?.email ?? "",
        callName,
        hostName: fullName(host),
        startsAt: booking.startsAt,
        minutes: booking.minutes,
        free: !booking.credits,
        notes: booking.notes ?? "",
        manageUrl: `${SITE.url}/coach/calls?booking=${String(booking._id)}`,
        forHost: true,
      }).catch((error) => console.error("Reminder email to host failed", error)),
      sendPushToUser(host._id, {
        title: "Call today",
        body: `${member?.firstName ?? "A member"}: ${callName} at ${time}.`,
        data: { url: "/sessions" },
      }).catch((error) => console.error("Reminder push to host failed", error))
    );
  }
  await Promise.all(jobs);
}
