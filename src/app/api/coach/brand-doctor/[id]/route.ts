import { markSubmissionSeen } from "../../../../../lib/brand-doctor";
import { isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { fail, ok } from "../../../../../lib/http";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

/** Mark a checkup as seen, with an optional note for the team. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) return fail("Only admins and the lead coach can do this.", 403);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    await markSubmissionSeen(coach, id, body.note);
    return ok({ seen: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
