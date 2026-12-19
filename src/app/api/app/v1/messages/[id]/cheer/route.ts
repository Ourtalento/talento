import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { chatChannel, publish } from "../../../../../../../lib/realtime";
import { Message } from "../../../../../../../models/Message";
import { findReadableMessage } from "../find";

/** Cheer a message (usually a commit), or take the cheer back. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const { message } = await findReadableMessage(id, viewer);
    if (message.deletedAt) throw new AppApiError("Message not found.", 404);
    const body = await readJson(request);
    const cheered = body.cheered !== false;
    const updated = await Message.findByIdAndUpdate(
      message._id,
      cheered ? { $addToSet: { cheerUserIds: viewer.id } } : { $pull: { cheerUserIds: viewer.id } },
      { new: true }
    );
    const cheers = updated?.cheerUserIds.length ?? 0;
    await publish(chatChannel(message.conversationId), "cheers", { id: String(message._id), cheers });
    return ok({ cheered, cheers });
  } catch (error) {
    return handleAppError(error);
  }
}
