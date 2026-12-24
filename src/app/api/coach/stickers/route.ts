import { broadcastRouteError, requireBroadcaster } from "../../../../lib/broadcasts";
import { connectToDatabase } from "../../../../lib/db";
import { fail, ok } from "../../../../lib/http";
import { createStickerPack, listStickerPacks, StickerError } from "../../../../lib/stickers";

export const dynamic = "force-dynamic";

function stickerError(error: unknown) {
  if (error instanceof StickerError) return fail(error.message, error.status);
  return broadcastRouteError(error);
}

/** Every sticker pack, with how often each was sent. Admins and the lead coach. */
export async function GET() {
  try {
    await requireBroadcaster();
    await connectToDatabase();
    return ok({ packs: await listStickerPacks() });
  } catch (error) {
    return stickerError(error);
  }
}

/** A new, hidden pack: { name }. */
export async function POST(request: Request) {
  try {
    await requireBroadcaster();
    await connectToDatabase();
    await createStickerPack(await request.json().catch(() => ({})));
    return ok({ packs: await listStickerPacks() }, 201);
  } catch (error) {
    return stickerError(error);
  }
}
