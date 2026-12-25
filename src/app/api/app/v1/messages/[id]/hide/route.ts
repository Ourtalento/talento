import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { Message } from "../../../../../../../models/Message";
import { findReadableMessage } from "../find";

/** "Delete for me": hides any message in a chat the viewer can read, for them only. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const { message } = await findReadableMessage(id, viewer);
    await Message.updateOne({ _id: message._id }, { $addToSet: { hiddenForIds: viewer.id } });
    return ok({ hidden: true });
  } catch (error) {
    return handleAppError(error);
  }
}
