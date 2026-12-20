import { broadcastRouteError, requireBroadcaster, searchPeople } from "../../../../../lib/broadcasts";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/** Finds people by name, email or username, to send an announcement to. */
export async function GET(request: Request) {
  try {
    await requireBroadcaster();
    return ok({ people: await searchPeople(new URL(request.url).searchParams.get("q") ?? "") });
  } catch (error) {
    return broadcastRouteError(error);
  }
}
