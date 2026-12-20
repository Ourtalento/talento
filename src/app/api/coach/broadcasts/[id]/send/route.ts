import { broadcastRouteError, requireBroadcaster, sendBroadcastBatch } from "../../../../../../lib/broadcasts";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";
// A batch of emails can take a while; stay well inside the function limit.
export const maxDuration = 60;

/** Sends the next batch of an announcement and says how far it has got. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireBroadcaster();
    const { id } = await params;
    return ok(await sendBroadcastBatch(id));
  } catch (error) {
    return broadcastRouteError(error);
  }
}
