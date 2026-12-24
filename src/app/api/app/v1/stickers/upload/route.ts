import { AppApiError } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer } from "../../../../../../lib/chat";
import { isChatPhotoStorageConfigured } from "../../../../../../lib/chat-photos";
import { ok } from "../../../../../../lib/http";
import { signStickerUpload } from "../../../../../../lib/stickers";

/** A signature to upload one photo that becomes their own sticker. */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    if (!isChatPhotoStorageConfigured()) throw new AppApiError("Photo uploads aren’t available yet.", 503);
    return ok(signStickerUpload(viewer.id));
  } catch (error) {
    return handleAppError(error);
  }
}
