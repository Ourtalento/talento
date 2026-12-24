import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { moveBooking } from "../../../../../../../lib/bookings";
import { ok } from "../../../../../../../lib/http";
import { toAppBooking } from "../../../../../../../lib/showing-up";
import { findOwnBooking } from "../../find";

export const dynamic = "force-dynamic";

/** Moves a call to another open time with the same host. Free: no credits change. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { booking } = await findOwnBooking(request, params);
    const body = await readJson(request);
    await moveBooking(booking, new Date(typeof body.start === "string" ? body.start : ""));
    return ok({ booking: toAppBooking(booking.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
