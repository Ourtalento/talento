import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { appViewer, REACTIONS, summarizeReactions } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { chatChannel, publish } from "../../../../../../../lib/realtime";
import { Message } from "../../../../../../../models/Message";
import { findReadableMessage } from "../find";

/**
 * React to a message, WhatsApp style: one emoji per person. Picking another
 * emoji swaps it; sending `emoji: null` takes the reaction off.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const { message, ctx } = await findReadableMessage(id, viewer);
    if (message.deletedAt) throw new AppApiError("Message not found.", 404);
    // People looking in from outside (a community preview) can read, not react.
    if (!ctx.canPost) throw new AppApiError(ctx.postBlockedReason || "You can’t react here.", 403);
    const body = await readJson(request);
    const emoji = body.emoji === null ? null : String(body.emoji ?? "");
    if (emoji !== null && !(REACTIONS as readonly string[]).includes(emoji)) throw new AppApiError("Pick one of the reactions.");

    await Message.updateOne({ _id: message._id }, { $pull: { reactions: { userId: viewer.id } } });
    const updated = emoji
      ? await Message.findByIdAndUpdate(message._id, { $push: { reactions: { userId: viewer.id, emoji } } }, { new: true }).lean<{
          reactions: { userId: unknown; emoji: string }[];
        }>()
      : await Message.findById(message._id, { reactions: 1 }).lean<{ reactions: { userId: unknown; emoji: string }[] }>();
    const raw = (updated?.reactions ?? []).map((r) => ({ userId: String(r.userId), emoji: r.emoji }));

    // Each open app works out "mine" for itself.
    await publish(chatChannel(message.conversationId), "reactions", { id: String(message._id), reactions: raw });
    return ok({ reactions: summarizeReactions(raw, viewer.id) });
  } catch (error) {
    return handleAppError(error);
  }
}
