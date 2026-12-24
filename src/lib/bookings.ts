import { Types } from "mongoose";
import { Engagement } from "../models/Engagement";
import { MentorBooking } from "../models/MentorBooking";
import { assertSlotOpen, BookingError, getHostSetup, isSlotTaken } from "./booking-slots";
import { notifyBooking, bookingCallName } from "./booking-notify";
import { lagosMonth } from "./lagos-time";

/**
 * Booking, moving and cancelling calls on Ourtalento's own calendar. The app,
 * the website dashboard and the admin all go through here, so the open-time
 * check, the meeting link, the programme session record and the
 * notifications always happen the same way.
 */

const MINUTE = 60 * 1000;
type BookingDoc = InstanceType<typeof MentorBooking>;

export async function createBooking(input: {
  userId: Types.ObjectId | string;
  hostId: Types.ObjectId | string;
  minutes: number;
  startsAt: Date;
  credits?: number;
  kickoff?: boolean;
  brandDoctorId?: unknown;
  engagementId?: unknown;
  notes?: string;
}) {
  await assertSlotOpen(input.hostId, input.minutes, input.startsAt);
  const setup = await getHostSetup(input.hostId);
  let booking: BookingDoc;
  try {
    booking = await MentorBooking.create({
      userId: input.userId,
      mentorId: input.hostId,
      minutes: input.minutes,
      credits: input.credits ?? 0,
      creditMonth: lagosMonth(),
      startsAt: input.startsAt,
      endsAt: new Date(input.startsAt.getTime() + input.minutes * MINUTE),
      meetingUrl: setup?.meetingUrl ?? "",
      kickoff: Boolean(input.kickoff),
      brandDoctorId: input.brandDoctorId ?? null,
      engagementId: input.engagementId ?? null,
      notes: (input.notes ?? "").trim().slice(0, 1000),
    });
  } catch (error) {
    if (isSlotTaken(error)) throw new BookingError("That time was just taken. Pick another time.");
    throw error;
  }
  if (booking.engagementId) await syncSession(booking);
  return booking;
}

/** Called once the booking is final (credits checked): tell everyone. */
export async function announceBooking(booking: BookingDoc) {
  await notifyBooking(booking.toObject(), "booked");
}

export async function moveBooking(booking: BookingDoc, startsAt: Date) {
  if (booking.status !== "booked") throw new BookingError("This call was cancelled. Book a new one.");
  await assertSlotOpen(booking.mentorId, booking.minutes, startsAt, booking._id);
  booking.startsAt = startsAt;
  booking.endsAt = new Date(startsAt.getTime() + booking.minutes * MINUTE);
  booking.reminderSentAt = null;
  try {
    await booking.save();
  } catch (error) {
    if (isSlotTaken(error)) throw new BookingError("That time was just taken. Pick another time.");
    throw error;
  }
  if (booking.engagementId) await syncSession(booking);
  await notifyBooking(booking.toObject(), "moved");
  return booking;
}

export async function cancelBooking(
  booking: BookingDoc,
  by: "member" | "host" | "admin",
  options: { reason?: string; refund: boolean }
) {
  if (booking.status === "cancelled") throw new BookingError("This call is already cancelled.");
  booking.status = "cancelled";
  booking.cancelledAt = new Date();
  booking.cancelledBy = by;
  booking.cancelReason = (options.reason ?? "").trim().slice(0, 300);
  booking.creditsRefunded = options.refund;
  await booking.save();
  if (booking.engagementId) await syncSession(booking);
  await notifyBooking(booking.toObject(), "cancelled", { reason: booking.cancelReason || undefined });
  return booking;
}

/** Moves the call to another host, keeping its time if they're free then. */
export async function changeHost(booking: BookingDoc, hostId: string) {
  if (booking.status !== "booked") throw new BookingError("This call was cancelled.");
  await assertSlotOpen(hostId, booking.minutes, booking.startsAt);
  const setup = await getHostSetup(hostId);
  booking.mentorId = new Types.ObjectId(hostId);
  booking.meetingUrl = setup?.meetingUrl ?? "";
  try {
    await booking.save();
  } catch (error) {
    if (isSlotTaken(error)) throw new BookingError("They already have a call then.");
    throw error;
  }
  if (booking.engagementId) await syncSession(booking);
  await notifyBooking(booking.toObject(), "moved");
  return booking;
}

/**
 * Keeps the Brand Build programme's session list in step with its booking,
 * so the client and coach dashboards keep showing sessions as before.
 */
async function syncSession(booking: BookingDoc) {
  const engagement = await Engagement.findById(booking.engagementId);
  if (!engagement) return;
  const status = booking.status === "cancelled" ? "cancelled" : booking.outcome === "done" ? "completed" : "scheduled";
  const details = {
    bookingId: booking._id,
    title: await bookingCallName(booking.toObject()),
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    status,
    meetingUrl: booking.meetingUrl ?? "",
  };
  const existing = engagement.sessions.find((s: { bookingId?: unknown }) => String(s.bookingId) === String(booking._id));
  if (existing) existing.set(details);
  else engagement.sessions.push(details);

  const hasScheduled = engagement.sessions.some((s: { status: string }) => s.status === "scheduled");
  if (engagement.status === "awaiting_booking" && hasScheduled) engagement.status = "booked";
  if (engagement.status === "booked" && !hasScheduled) engagement.status = "awaiting_booking";
  await engagement.save();
}

export { syncSession as syncProgrammeSession };
