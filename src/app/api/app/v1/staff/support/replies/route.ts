import { AppApiError, requireAppUser } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { ok } from "../../../../../../../lib/http";
import { isSupportAgent } from "../../../../../../../lib/support";
import { listSupportReplies } from "../../../../../../../lib/support-replies";

export const dynamic = "force-dynamic";

/** Saved replies, for support staff answering in the app. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    if (!isSupportAgent(user)) throw new AppApiError("This is for customer support.", 403);
    return ok({ replies: await listSupportReplies() });
  } catch (error) {
    return handleAppError(error);
  }
}
