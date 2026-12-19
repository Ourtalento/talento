import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { getProgress } from "../../../../../lib/progress";

export const dynamic = "force-dynamic";

/** Streak, Growth Score (with its change since last week) and this month's tracker. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    return ok(await getProgress(user._id));
  } catch (error) {
    return handleAppError(error);
  }
}
