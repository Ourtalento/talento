import { BookingError } from "../../../../../lib/booking-slots";
import { fail, ok } from "../../../../../lib/http";
import { changeProgrammeSession } from "../../../../../lib/programme-booking";
import { getCurrentUserDocument } from "../../../../../lib/server-auth";

export const dynamic = "force-dynamic";

/** Moves or cancels a programme session: { action: "reschedule", start } or { action: "cancel", reason }. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUserDocument();
  if (!user) return fail("Sign in first.", 401);
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const booking = await changeProgrammeSession(user, id, body);
    return ok({ status: booking.status, startsAt: booking.startsAt });
  } catch (error) {
    if (error instanceof BookingError) return fail(error.message, error.status);
    console.error("Programme booking change failed", error);
    return fail("Something went wrong. Try again.", 500);
  }
}
