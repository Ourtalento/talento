import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { earningRules, getPointsSummary } from "../../../../../lib/points";

export const dynamic = "force-dynamic";

/** Your Growth points: balance, today's progress towards the daily limit, how to earn, and history. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const url = new URL(request.url);
    const summary = await getPointsSummary(user._id, {
      before: url.searchParams.get("before") ?? "",
      limit: Number(url.searchParams.get("limit") ?? 30),
    });
    return ok({ ...summary, rules: earningRules() });
  } catch (error) {
    return handleAppError(error);
  }
}
