import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer, markTyping, requireChat } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

export const dynamic = "force-dynamic";

/** "I'm typing": the app sends this every few seconds while someone types. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    if (!ctx.canPost) throw new AppApiError("You can’t post here.", 403);
    await markTyping(ctx, viewer);
    return ok({ ok: true });
  } catch (error) {
    return handleAppError(error);
  }
}
