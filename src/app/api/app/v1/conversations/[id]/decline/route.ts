import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer, requireChat, summarize, type ConversationLike } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { Conversation } from "../../../../../../../models/Conversation";

/** Declines a message request. The sender isn't told, and can't message again. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    const { conversation } = ctx;
    if (conversation.kind !== "dm" || conversation.status !== "request" || String(conversation.requestedBy) === viewer.id) {
      throw new AppApiError("There’s no request to answer here.", 409);
    }
    const updated = await Conversation.findByIdAndUpdate(conversation._id, { $set: { status: "declined" } }, { new: true }).lean<ConversationLike>();
    return ok({ conversation: await summarize(updated!, viewer) });
  } catch (error) {
    return handleAppError(error);
  }
}
