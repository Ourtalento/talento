import { AppApiError } from "../../../../../../../lib/app-auth";
import { readJson } from "../../../../../../../lib/app-http";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { canOpen, fileLink, findPublishedItem, isPlayableVideo, ownedItemIds } from "../../../../../../../lib/catalogue/library";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

/** A link to the item's file (or one lesson's) that stops working after an hour. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const item = await findPublishedItem(slug);
    const owned = (await ownedItemIds(viewer.id)).has(String(item._id));
    if (!canOpen(item, viewer, owned)) {
      throw new AppApiError(item.access === "members" ? "This is for Growth Circle members." : "Buy this to open it.", 403);
    }
    const lessonKey = String((await readJson(request)).lesson ?? "");
    const file = lessonKey ? item.lessons?.find((l) => l.key === lessonKey)?.file : item.file;
    const url = file ? fileLink(file) : "";
    if (!url) throw new AppApiError("This file isn’t ready yet.", 404);
    // "video": play it in the app; "file": open it in the browser.
    return ok({ url, kind: file && isPlayableVideo(file) ? "video" : "file", expiresInSeconds: 3600 });
  } catch (error) {
    return catalogueAppError(error);
  }
}
