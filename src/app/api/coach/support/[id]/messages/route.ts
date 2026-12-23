import { getViewer, loadMessages, markRead, requireChat, sendMessage } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";
import { requirePortalUser } from "../../../../../../lib/staff";
import { AppApiError } from "../../../../../../lib/app-auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function supportChat(id: string) {
  const user = await requirePortalUser(["support"]);
  const viewer = await getViewer(user.toObject());
  const ctx = await requireChat(id, viewer);
  if (ctx.conversation.kind !== "support") throw new AppApiError("Chat not found.", 404);
  return { viewer, ctx };
}

/** A support chat's latest messages; reading it marks it read for this agent. */
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const { viewer, ctx } = await supportChat(id);
    const page = await loadMessages(ctx, viewer, null);
    await markRead(ctx.conversation._id, viewer.id);
    return ok(page);
  } catch (error) {
    return teamRouteError(error);
  }
}

/** Replies to the member. They get a push in the app. */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const { viewer, ctx } = await supportChat(id);
    const body = (await request.json().catch(() => ({}))) as { text?: unknown };
    const message = await sendMessage(ctx, viewer, { text: String(body.text ?? "") });
    return ok({ message }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
