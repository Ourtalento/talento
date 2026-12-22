import { requireCoach } from "../../../../lib/coaching";
import { ok } from "../../../../lib/http";
import { teamRouteError } from "../../../../lib/showing-up-admin";
import { addTeamMember } from "../../../../lib/team-admin";

/** Admins and the lead coach add a coach, mentor or community manager. */
export async function POST(request: Request) {
  try {
    const actor = await requireCoach();
    const body = await request.json().catch(() => ({}));
    return ok({ team: await addTeamMember(actor, body) }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
