import { AppApiError } from "../../../../../../../lib/app-auth";
import { readJson } from "../../../../../../../lib/app-http";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { canOpen, fileFormat, fileLink, findPublishedItem, isPlayableVideo, ownedItemIds } from "../../../../../../../lib/catalogue/library";
import { logLibraryOpen } from "../../../../../../../lib/catalogue/reviews";
import { appViewer } from "../../../../../../../lib/chat";
import { streamReadiness } from "../../../../../../../lib/bunny-large";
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
    const body = await readJson(request);
    const lessonKey = String(body.lesson ?? "");
    // part "audio": a book's audio version.
    const file = lessonKey
      ? item.lessons?.find((l) => l.key === lessonKey)?.file
      : body.part === "audio"
        ? item.audio
        : item.file;
    const url = file ? fileLink(file) : "";
    if (!url) throw new AppApiError("This file isn’t ready yet.", 404);
    // A video Bunny is still preparing would only show 0:00 in the player.
    const stream = file?.publicId ? await streamReadiness(file.publicId) : { state: "unknown" as const };
    if (stream.state === "processing") {
      throw new AppApiError(`This video is still being prepared${stream.progress ? ` (${stream.progress}%)` : ""}. Try again in a few minutes.`, 409);
    }
    if (stream.state === "failed") throw new AppApiError("This video didn’t upload properly. Ask the team to upload it again.", 409);
    // Counted for the admin's views, and so they can rate it.
    await logLibraryOpen(item._id, viewer.id);
    // kind (older apps): "video" plays in the app, "file" opens in the browser.
    // format (newer apps): also "pdf" for the reader and "audio" for the player.
    return ok({
      url,
      kind: file && isPlayableVideo(file) ? "video" : "file",
      format: file ? fileFormat(file) : "file",
      // An MP4 copy the app plays if streaming fails.
      fallbackUrl: stream.state === "ready" ? stream.mp4Url : null,
      expiresInSeconds: 3600,
    });
  } catch (error) {
    return catalogueAppError(error);
  }
}
