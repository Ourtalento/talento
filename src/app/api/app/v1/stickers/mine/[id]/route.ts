import { handleAppError, noContent } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { removeSticker } from "../../../../../../../lib/stickers";

/** Removes one of their own stickers. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    await removeSticker(viewer.id, id);
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
