import { catalogueAppError } from "../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../lib/chat";
import { loadEvents } from "../../../../../lib/circle-feed";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/**
 * Live classes: the Growth Circle sessions the team schedules in the coach
 * portal. Everyone sees what's coming up; join links and recordings are for
 * members only.
 */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    const { upcoming, past } = await loadEvents(viewer.id);
    const strip = <T extends { joinUrl: string; recordingUrl: string }>(c: T) =>
      viewer.member ? { ...c, locked: false } : { ...c, joinUrl: "", recordingUrl: "", locked: true };
    return ok({ upcoming: upcoming.map(strip), past: past.map(strip), member: viewer.member });
  } catch (error) {
    return catalogueAppError(error);
  }
}
