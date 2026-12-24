import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { cancelBooking } from "../../../../../../../lib/bookings";
import { getCallCredits } from "../../../../../../../lib/call-credits";
import { ok } from "../../../../../../../lib/http";
import { AppApiError } from "../../../../../../../lib/app-auth";
import { FREE_CANCEL_MS, toAppBooking } from "../../../../../../../lib/showing-up";
import { findOwnBooking } from "../../find";

export const dynamic = "force-dynamic";

/** Cancels a call. More than 24 hours ahead, the credits come back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user, booking } = await findOwnBooking(request, params);
    if (booking.startsAt.getTime() <= Date.now()) throw new AppApiError("This call has already started.", 409);
    const body = await readJson(request).catch(() => ({}) as Record<string, unknown>);
    await cancelBooking(booking, "member", {
      reason: typeof body.reason === "string" ? body.reason : "",
      refund: booking.startsAt.getTime() - Date.now() > FREE_CANCEL_MS,
    });
    return ok({ booking: toAppBooking(booking.toObject()), credits: await getCallCredits(user) });
  } catch (error) {
    return handleAppError(error);
  }
}
