import { readJson } from "../../../../../../../lib/app-http";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { findPublishedItem } from "../../../../../../../lib/catalogue/library";
import { logLibraryProgress } from "../../../../../../../lib/catalogue/reviews";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

/** How far they got: `{ progress: 0–100 }`. Only ever goes up. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const item = await findPublishedItem(slug);
    const body = await readJson(request);
    return ok(await logLibraryProgress(item._id, viewer.id, body.progress));
  } catch (error) {
    return catalogueAppError(error);
  }
}
