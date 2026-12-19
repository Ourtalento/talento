import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { ok } from "../../../../../../../lib/http";
import { toAppBooking } from "../../../../../../../lib/showing-up";
import { findOwnBooking } from "../../find";

export const dynamic = "force-dynamic";

/** Rates a finished call, with an optional written review shown on the mentor's profile. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { booking } = await findOwnBooking(request, params);
    if (booking.status === "cancelled" || booking.endsAt.getTime() > Date.now()) {
      throw new AppApiError("You can rate a call once it has happened.", 409);
    }
    const body = await readJson(request);
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new AppApiError("Rate from 1 to 5 stars.", 400);
    booking.rating = rating;
    booking.review = typeof body.review === "string" ? body.review.trim().slice(0, 1000) : "";
    await booking.save();
    return ok({ booking: toAppBooking(booking.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
