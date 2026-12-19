import { requireCoach } from "../../../../../lib/coaching";
import { updatePod } from "../../../../../lib/community-admin";
import { ok } from "../../../../../lib/http";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

/** Renames a pod, changes its check-in, adds members by email, removes one, or archives it. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const pod = await updatePod(coach, id, await request.json().catch(() => ({})));
    return ok({ id: String(pod._id), members: pod.memberIds.length });
  } catch (error) {
    return teamRouteError(error);
  }
}
