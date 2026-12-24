import { broadcastRouteError, requireBroadcaster } from "../../../../../lib/broadcasts";
import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok } from "../../../../../lib/http";
import { deleteStickerPack, listStickerPacks, StickerError, updateStickerPack } from "../../../../../lib/stickers";

function stickerError(error: unknown) {
  if (error instanceof StickerError) return fail(error.message, error.status);
  return broadcastRouteError(error);
}

/** Rename, publish or hide, add a sticker or remove one. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireBroadcaster();
    await connectToDatabase();
    const { id } = await params;
    await updateStickerPack(id, await request.json().catch(() => ({})));
    return ok({ packs: await listStickerPacks() });
  } catch (error) {
    return stickerError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireBroadcaster();
    await connectToDatabase();
    const { id } = await params;
    await deleteStickerPack(id);
    return ok({ packs: await listStickerPacks() });
  } catch (error) {
    return stickerError(error);
  }
}
