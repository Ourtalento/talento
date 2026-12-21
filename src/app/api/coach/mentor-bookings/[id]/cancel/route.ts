import { cancelMentorBooking } from "../../../../../../lib/admin-bookings";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";

/** Cancels a member's mentor call from the bookings calendar. Credits come back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    await cancelMentorBooking(coach, id, body.reason);
    return ok({ cancelled: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
