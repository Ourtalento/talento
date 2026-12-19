import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { cancelCalBooking } from "../../../../../../../lib/cal-api";
import { getCallCredits } from "../../../../../../../lib/call-credits";
import { ok } from "../../../../../../../lib/http";
import { FREE_CANCEL_MS, toAppBooking } from "../../../../../../../lib/showing-up";
import { findOwnBooking } from "../../find";

export const dynamic = "force-dynamic";

/** Cancels a call. More than 24 hours ahead, the credits come back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user, booking } = await findOwnBooking(request, params);
    if (booking.status === "cancelled") throw new AppApiError("This call is already cancelled.", 409);
    if (booking.startsAt.getTime() <= Date.now()) throw new AppApiError("This call has already started.", 409);

    if (booking.calBookingUid) await cancelCalBooking(booking.calBookingUid);
    booking.status = "cancelled";
    booking.cancelledAt = new Date();
    booking.creditsRefunded = booking.startsAt.getTime() - Date.now() > FREE_CANCEL_MS;
    await booking.save();
    return ok({ booking: toAppBooking(booking.toObject()), credits: await getCallCredits(user) });
  } catch (error) {
    return handleAppError(error);
  }
}
