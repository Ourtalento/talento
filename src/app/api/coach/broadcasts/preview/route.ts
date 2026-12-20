import { broadcastRouteError, previewBroadcast, readBroadcastInput, requireBroadcaster } from "../../../../../lib/broadcasts";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/** How many people an announcement will reach. Sends nothing. */
export async function POST(request: Request) {
  try {
    await requireBroadcaster();
    const input = readBroadcastInput(await request.json().catch(() => ({})), { forPreview: true });
    return ok({ preview: await previewBroadcast(input) });
  } catch (error) {
    return broadcastRouteError(error);
  }
}
