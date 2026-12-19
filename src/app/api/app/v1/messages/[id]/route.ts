import { AppApiError } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer, previewOf } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { chatChannel, publish } from "../../../../../../lib/realtime";
import { Conversation } from "../../../../../../models/Conversation";
import { findReadableMessage } from "./find";

/** Authors remove their own messages; moderators can remove any in their chats. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const { message, ctx } = await findReadableMessage(id, viewer);
    const mine = String(message.authorId) === viewer.id;
    if (!mine && !ctx.moderator) throw new AppApiError("You can only remove your own messages.", 403);
    if (!message.deletedAt) {
      message.deletedAt = new Date();
      message.deletedBy = viewer.id;
      await message.save();
      await Conversation.updateOne(
        { _id: message.conversationId, lastMessageAt: message.createdAt },
        { $set: { lastMessagePreview: previewOf(message) } }
      );
      await publish(chatChannel(message.conversationId), "removed", { id: String(message._id) });
    }
    return ok({ deleted: true });
  } catch (error) {
    return handleAppError(error);
  }
}
