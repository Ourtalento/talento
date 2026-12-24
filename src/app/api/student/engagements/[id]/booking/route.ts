import { BookingError } from "../../../../../../lib/booking-slots";
import { fail, ok } from "../../../../../../lib/http";
import { addDays, lagosDay } from "../../../../../../lib/lagos-time";
import { bookProgrammeSession, programmeSlots } from "../../../../../../lib/programme-booking";
import { getCurrentUserDocument } from "../../../../../../lib/server-auth";

export const dynamic = "force-dynamic";

function bookingFail(error: unknown) {
  if (error instanceof BookingError) return fail(error.message, error.status);
  console.error("Programme booking failed", error);
  return fail("Something went wrong. Try again.", 500);
}

/** Open times with the client's coach: ?from=YYYY-MM-DD&to=YYYY-MM-DD. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUserDocument();
  if (!user) return fail("Sign in first.", 401);
  try {
    const { id } = await params;
    const search = new URL(request.url).searchParams;
    const from = search.get("from") ?? lagosDay();
    const to = search.get("to") ?? addDays(from, 41);
    return ok(await programmeSlots(user, id, from, to));
  } catch (error) {
    return bookingFail(error);
  }
}

/** Books a session: { start, notes }. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUserDocument();
  if (!user) return fail("Sign in first.", 401);
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const booking = await bookProgrammeSession(user, id, String(body.start ?? ""), typeof body.notes === "string" ? body.notes : "");
    return ok({ bookingId: String(booking._id), startsAt: booking.startsAt, meetingUrl: booking.meetingUrl }, 201);
  } catch (error) {
    return bookingFail(error);
  }
}
