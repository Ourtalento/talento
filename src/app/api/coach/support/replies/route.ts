import { readJson } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { requirePortalUser } from "../../../../../lib/staff";
import { createSupportReply, listSupportReplies, supportReplyRouteError } from "../../../../../lib/support-replies";

export const dynamic = "force-dynamic";

/** Saved replies for the support inbox. */
export async function GET() {
  try {
    await requirePortalUser(["support"]);
    return ok({ replies: await listSupportReplies() });
  } catch (error) {
    return supportReplyRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requirePortalUser(["support"]);
    return ok({ reply: await createSupportReply(await readJson(request)) }, 201);
  } catch (error) {
    return supportReplyRouteError(error);
  }
}
