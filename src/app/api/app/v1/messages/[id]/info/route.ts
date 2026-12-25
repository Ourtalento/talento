import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer, messageInfo } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { findReadableMessage } from "../find";

export const dynamic = "force-dynamic";

/** "Info" on your own message: when it was sent, and who has seen it and when. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const { message, ctx } = await findReadableMessage(id, viewer);
    return ok(await messageInfo(message.toObject(), ctx, viewer));
  } catch (error) {
    return handleAppError(error);
  }
}
