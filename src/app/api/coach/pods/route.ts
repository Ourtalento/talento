import { requireCoach } from "../../../../lib/coaching";
import { createPod } from "../../../../lib/community-admin";
import { ok } from "../../../../lib/http";
import { teamRouteError } from "../../../../lib/showing-up-admin";

/** Creates a pod: { name, checkIn, members: "email, email, …" }. Members get a push. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const pod = await createPod(coach, await request.json().catch(() => ({})));
    return ok({ id: String(pod._id) }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
