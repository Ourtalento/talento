import { handleAppError } from "../../../../../lib/app-http";
import { appViewer } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { stickerLibrary } from "../../../../../lib/stickers";

export const dynamic = "force-dynamic";

/** The sticker sheet: every published pack, and their own saved stickers. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    return ok(await stickerLibrary(viewer.id));
  } catch (error) {
    return handleAppError(error);
  }
}
