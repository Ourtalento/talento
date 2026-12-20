import { ok } from "../../../../../lib/http";
import { pointsRouteError, requirePointsAdmin, searchMembersWithPoints } from "../../../../../lib/points-admin";

export const dynamic = "force-dynamic";

/** Finds members by name, email or username, with their points balances. */
export async function GET(request: Request) {
  try {
    await requirePointsAdmin();
    return ok({ people: await searchMembersWithPoints(new URL(request.url).searchParams.get("q") ?? "") });
  } catch (error) {
    return pointsRouteError(error);
  }
}
