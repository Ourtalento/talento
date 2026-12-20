import { readJson } from "../../../../../../lib/app-http";
import { listProgress, saveProgress } from "../../../../../../lib/catalogue/progress";
import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

/** Your Library progress: finished lessons and last page read, per item. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    return ok({ progress: await listProgress(viewer.id) });
  } catch (error) {
    return catalogueAppError(error);
  }
}

/** Saves progress: `{ items: [{ id, completedLessons?, page? }] }`. Lessons are only ever added. */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    const body = await readJson(request);
    return ok(await saveProgress(viewer.id, body.items));
  } catch (error) {
    return catalogueAppError(error);
  }
}
