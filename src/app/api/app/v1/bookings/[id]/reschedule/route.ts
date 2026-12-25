import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { moveBooking } from "../../../../../../../lib/bookings";
import { ok } from "../../../../../../../lib/http";
import { FREE_CANCEL_MS, toAppBooking } from "../../../../../../../lib/showing-up";
import { findOwnBooking } from "../../find";

export const dynamic = "force-dynamic";

/**
 * Moves a call to another open time with the same host. Free: no credits
 * change. Only while the call is more than 24 hours away; after that it can
 * only be cancelled.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { booking } = await findOwnBooking(request, params);
    if (booking.status === "booked" && booking.startsAt.getTime() - Date.now() < FREE_CANCEL_MS) {
      throw new AppApiError("You can only move a call up to 24 hours before it starts.", 400);
    }
    const body = await readJson(request);
    await moveBooking(booking, new Date(typeof body.start === "string" ? body.start : ""));
    return ok({ booking: toAppBooking(booking.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
