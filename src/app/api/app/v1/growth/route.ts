import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { getGrowth, isGrowthRange } from "../../../../../lib/growth";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/** The Growth screen: score parts, streaks, activity, goals, task completion and community stats. `?range=7d|30d|90d|all`. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const range = new URL(request.url).searchParams.get("range") ?? "30d";
    if (!isGrowthRange(range)) throw new AppApiError("Choose 7d, 30d, 90d or all.", 400);
    return ok(await getGrowth(user._id, range));
  } catch (error) {
    return handleAppError(error);
  }
}
