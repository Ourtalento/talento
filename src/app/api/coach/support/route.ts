import { ok } from "../../../../lib/http";
import { teamRouteError } from "../../../../lib/showing-up-admin";
import { requirePortalUser } from "../../../../lib/staff";
import { listSupportChats, waitingSupportCount } from "../../../../lib/support";

export const dynamic = "force-dynamic";

/** The support inbox in the portal. */
export async function GET(request: Request) {
  try {
    const user = await requirePortalUser(["support"]);
    const params = new URL(request.url).searchParams;
    const [chats, waiting] = await Promise.all([
      listSupportChats(String(user._id), { waiting: params.get("waiting") === "1", q: params.get("q") ?? "" }),
      waitingSupportCount(),
    ]);
    return ok({ chats, waiting });
  } catch (error) {
    return teamRouteError(error);
  }
}
