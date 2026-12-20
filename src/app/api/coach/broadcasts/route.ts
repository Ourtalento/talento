import { broadcastRouteError, createBroadcast, listBroadcasts, readBroadcastInput, requireBroadcaster } from "../../../../lib/broadcasts";
import { ok } from "../../../../lib/http";

export const dynamic = "force-dynamic";

/** Past announcements, newest first. */
export async function GET() {
  try {
    await requireBroadcaster();
    return ok({ broadcasts: await listBroadcasts() });
  } catch (error) {
    return broadcastRouteError(error);
  }
}

/** Saves an announcement and its audience. The portal then sends it in batches. */
export async function POST(request: Request) {
  try {
    const coach = await requireBroadcaster();
    const input = readBroadcastInput(await request.json().catch(() => ({})));
    const broadcast = await createBroadcast(coach, input);
    return ok({ id: String(broadcast._id), recipients: broadcast.recipients }, 201);
  } catch (error) {
    return broadcastRouteError(error);
  }
}
