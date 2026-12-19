import { requireCoach } from "../../../../lib/coaching";
import { createCommunity } from "../../../../lib/community-admin";
import { ok } from "../../../../lib/http";
import { teamRouteError } from "../../../../lib/showing-up-admin";

/** Creates a community (admins and the lead coach). */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const community = await createCommunity(coach, await request.json().catch(() => ({})));
    return ok({ slug: community.slug }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
