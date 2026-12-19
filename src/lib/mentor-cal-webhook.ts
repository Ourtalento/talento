import { MentorBooking } from "../models/MentorBooking";
import type { CalWebhookBody } from "./consulting";
import { FREE_CANCEL_MS } from "./showing-up";

/**
 * Keeps app mentor calls in step when someone moves or cancels them in
 * cal.com directly (from the invite email, say). Returns null when the booking
 * isn't an app call, so the programme handler can take it.
 */
export async function applyCalMentorBooking(body: CalWebhookBody, now = new Date()) {
  const payload = body.payload;
  if (!payload?.uid) return null;
  const previousUid = payload.rescheduleUid ?? payload.fromReschedule;
  const booking = await MentorBooking.findOne({ calBookingUid: { $in: [payload.uid, previousUid].filter(Boolean) } });
  if (!booking) return null;

  if (body.triggerEvent === "BOOKING_CANCELLED") {
    if (booking.status !== "cancelled") {
      booking.status = "cancelled";
      booking.cancelledAt = now;
      booking.creditsRefunded = booking.startsAt.getTime() - now.getTime() > FREE_CANCEL_MS;
    }
  } else if (body.triggerEvent === "BOOKING_RESCHEDULED" || body.triggerEvent === "BOOKING_CREATED") {
    if (payload.startTime) booking.startsAt = new Date(payload.startTime);
    if (payload.endTime) booking.endsAt = new Date(payload.endTime);
    booking.calBookingUid = payload.uid;
    const url = payload.videoCallData?.url ?? (payload.location?.startsWith("http") ? payload.location : "");
    if (url) booking.meetingUrl = url;
  } else {
    return { handled: false, reason: "ignored_trigger" };
  }
  await booking.save();
  return { handled: true, mentorBookingId: String(booking._id), status: booking.status };
}
