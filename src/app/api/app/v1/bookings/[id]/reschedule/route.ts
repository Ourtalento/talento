import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { calMeetingUrl, rescheduleCalBooking } from "../../../../../../../lib/cal-api";
import { confirmBooking } from "../../../../../../../lib/booking-confirmations";
import { ok } from "../../../../../../../lib/http";
import { toAppBooking } from "../../../../../../../lib/showing-up";
import { findOwnBooking } from "../../find";

export const dynamic = "force-dynamic";

/** Moves a call to another open time. Free: no credits change. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { booking } = await findOwnBooking(request, params);
    if (booking.status === "cancelled") throw new AppApiError("This call was cancelled. Book a new one.", 409);
    const body = await readJson(request);
    const startsAt = new Date(typeof body.start === "string" ? body.start : "");
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() + 60 * 60 * 1000) {
      throw new AppApiError("Pick a time at least an hour from now.", 400);
    }
    if (!booking.calBookingUid) throw new AppApiError("This call can’t be moved. Cancel it and book again.", 409);

    try {
      const cal = await rescheduleCalBooking(booking.calBookingUid, startsAt.toISOString());
      booking.calBookingUid = cal.uid ?? booking.calBookingUid;
      booking.startsAt = new Date(cal.start ?? startsAt);
      booking.endsAt = cal.end ? new Date(cal.end) : new Date(startsAt.getTime() + booking.minutes * 60 * 1000);
      booking.meetingUrl = calMeetingUrl(cal) || booking.meetingUrl;
    } catch (error) {
      console.error("cal.com reschedule failed", error);
      throw new AppApiError("That time was just taken. Pick another.", 409);
    }
    await booking.save();
    await confirmBooking({
      userId: booking.userId,
      callName: booking.kickoff ? "free kick-off call" : `${booking.minutes}-minute mentor call`,
      startsAt: booking.startsAt,
      minutes: booking.minutes,
      meetingUrl: booking.meetingUrl ?? "",
      moved: true,
    });
    return ok({ booking: toAppBooking(booking.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
