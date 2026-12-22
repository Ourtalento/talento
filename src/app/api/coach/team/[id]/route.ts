import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";
import { teamRouteError } from "../../../../../lib/showing-up-admin";
import { updateTeamMember } from "../../../../../lib/team-admin";

/** Turn a team member on or off, change a manager's communities, or resend the invite. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireCoach();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    return ok({ team: await updateTeamMember(actor, id, body) });
  } catch (error) {
    return teamRouteError(error);
  }
}
