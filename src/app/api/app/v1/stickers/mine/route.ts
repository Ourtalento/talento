import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { saveSticker } from "../../../../../../lib/stickers";

/** Save to "My stickers": { url } from a chat or pack, or { url, publicId } after uploading a photo. */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    return ok({ sticker: await saveSticker(viewer.id, await readJson(request)) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
