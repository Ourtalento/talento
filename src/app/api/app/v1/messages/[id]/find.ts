import { Types } from "mongoose";
import { AppApiError } from "../../../../../../lib/app-auth";
import { requireChat, type Viewer } from "../../../../../../lib/chat";
import { Message } from "../../../../../../models/Message";

/** A message in a chat the viewer can read. */
export async function findReadableMessage(id: string, viewer: Viewer) {
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Message not found.", 404);
  const message = await Message.findById(id);
  if (!message) throw new AppApiError("Message not found.", 404);
  const ctx = await requireChat(String(message.conversationId), viewer);
  return { message, ctx };
}
