import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { createGoalFor, teamRouteError } from "../../../../../../lib/showing-up-admin";

/** Set a goal for a member. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const goal = await createGoalFor(coach, id, await request.json().catch(() => ({})));
    return ok({ goalId: String(goal._id) }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
