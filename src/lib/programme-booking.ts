import { Types } from "mongoose";
import { Engagement } from "../models/Engagement";
import { MentorBooking } from "../models/MentorBooking";
import { getHostSlots, programmeHost, BookingError } from "./booking-slots";
import { announceBooking, cancelBooking, createBooking, moveBooking } from "./bookings";
import { BOOKABLE_STATUSES } from "./consulting";
import { AUDIT_SESSION_MINUTES } from "./offers";
import { engagementName } from "./offers";

/**
 * Brand Build (and older audit) clients book their sessions on the website,
 * with their coach, on our own calendar. Free: the sessions are part of what
 * they paid for. Up to two upcoming sessions at a time.
 */

const MAX_UPCOMING = 2;
const FREE_CHANGE_MS = 24 * 60 * 60 * 1000;

type Owner = { _id: Types.ObjectId | string };

export function sessionMinutes(offer: string) {
  return offer === "audit" ? AUDIT_SESSION_MINUTES : 60;
}

async function ownEngagement(user: Owner, id: string) {
  const engagement = Types.ObjectId.isValid(id) ? await Engagement.findOne({ _id: id, userId: user._id }) : null;
  if (!engagement) throw new BookingError("Programme not found.", 404);
  if (engagement.sprint || !BOOKABLE_STATUSES.includes(engagement.status)) {
    throw new BookingError("There’s nothing to book on this programme right now.", 409);
  }
  return engagement;
}

/** What the booking page needs: the programme, its host and the open days. */
export async function programmeSlots(user: Owner, engagementId: string, from: string, to: string) {
  const engagement = await ownEngagement(user, engagementId);
  const hostId = await programmeHost(engagement);
  if (!hostId) throw new BookingError("No coach is taking bookings yet. We’ll be in touch.", 409);
  const minutes = sessionMinutes(engagement.offer);
  return { name: engagementName(engagement), minutes, hostId, days: await getHostSlots(hostId, minutes, from, to) };
}

export async function bookProgrammeSession(user: Owner, engagementId: string, start: string, notes = "") {
  const engagement = await ownEngagement(user, engagementId);
  const hostId = await programmeHost(engagement);
  if (!hostId) throw new BookingError("No coach is taking bookings yet. We’ll be in touch.", 409);
  const upcoming = await MentorBooking.countDocuments({ engagementId: engagement._id, status: "booked", startsAt: { $gt: new Date() } });
  if (upcoming >= MAX_UPCOMING) throw new BookingError("You already have two sessions coming up. Book the next one after your next call.");
  const booking = await createBooking({
    userId: user._id,
    hostId,
    minutes: sessionMinutes(engagement.offer),
    startsAt: new Date(start),
    engagementId: engagement._id,
    notes,
  });
  await announceBooking(booking);
  return booking;
}

async function ownBooking(user: Owner, id: string) {
  const booking = Types.ObjectId.isValid(id) ? await MentorBooking.findOne({ _id: id, userId: user._id }) : null;
  if (!booking) throw new BookingError("Booking not found.", 404);
  return booking;
}

export async function programmeBooking(user: Owner, id: string) {
  const booking = await ownBooking(user, id);
  return booking;
}

/** Move or cancel a session. Inside 24 hours, message the team instead. */
export async function changeProgrammeSession(user: Owner, id: string, input: { action?: unknown; start?: unknown; reason?: unknown }) {
  const booking = await ownBooking(user, id);
  if (booking.status !== "booked") throw new BookingError("This session was cancelled.");
  if (booking.startsAt.getTime() - Date.now() < FREE_CHANGE_MS) {
    throw new BookingError("It’s less than 24 hours away. Message the team to move it.");
  }
  if (input.action === "cancel") {
    return cancelBooking(booking, "member", { reason: String(input.reason ?? ""), refund: true });
  }
  if (input.action === "reschedule") return moveBooking(booking, new Date(String(input.start ?? "")));
  throw new BookingError("Unknown action.", 400);
}
