import { Types } from "mongoose";
import { canCoachEngagement, requireCoach } from "../../../../../../../lib/coaching";
import { coachRouteError } from "../../../../../../../lib/coach-route";
import { fail, ok } from "../../../../../../../lib/http";
import { Engagement } from "../../../../../../../models/Engagement";

/** Mark a session completed or cancelled, and keep session notes. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; sessionId: string }> }
) {
  try {
    const coach = await requireCoach();
    const { id, sessionId } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Engagement not found.", 404);

    const engagement = await Engagement.findById(id);
    if (!engagement || !canCoachEngagement(coach, engagement)) return fail("Engagement not found.", 404);

    const session = engagement.sessions.id(sessionId);
    if (!session) return fail("Session not found.", 404);

    const body = await request.json().catch(() => ({}));
    if (body.status !== undefined) {
      if (!["scheduled", "completed", "cancelled"].includes(body.status)) return fail("Unknown session status.");
      session.status = body.status;
    }
    if (body.notes !== undefined) session.notes = String(body.notes).slice(0, 10000);

    // A first completed session means the programme is under way.
    if (session.status === "completed" && ["awaiting_booking", "booked"].includes(engagement.status)) {
      engagement.status = "in_progress";
      engagement.startedAt = engagement.startedAt ?? new Date();
      if (engagement.offer === "brand_build" && !engagement.currentWeek) engagement.currentWeek = 1;
    }

    await engagement.save();
    return ok({ session: { id: String(session._id), status: session.status } });
  } catch (error) {
    return coachRouteError(error);
  }
}
