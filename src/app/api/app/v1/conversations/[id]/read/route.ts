import { handleAppError, noContent } from "../../../../../../../lib/app-http";
import { appViewer, markRead, requireChat } from "../../../../../../../lib/chat";

/** Marks everything in the chat as read. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    await markRead(ctx.conversation._id, viewer.id);
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
