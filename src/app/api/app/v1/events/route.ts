import { listAppEvents } from "../../../../../lib/catalogue/events";
import { catalogueAppError } from "../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/** Upcoming events, with the viewer's tickets. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    return ok({ events: await listAppEvents(viewer.id) });
  } catch (error) {
    return catalogueAppError(error);
  }
}
