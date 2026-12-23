import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { isSupportAgent, listSupportChats, waitingSupportCount } from "../../../../../../lib/support";

export const dynamic = "force-dynamic";

/** The support inbox, for customer support and admins in the app. ?waiting=1 for unanswered only. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    if (!isSupportAgent(user)) throw new AppApiError("This is for customer support.", 403);
    const params = new URL(request.url).searchParams;
    const [chats, waiting] = await Promise.all([
      listSupportChats(String(user._id), { waiting: params.get("waiting") === "1", q: params.get("q") ?? "" }),
      waitingSupportCount(),
    ]);
    return ok({ chats, waiting });
  } catch (error) {
    return handleAppError(error);
  }
}
