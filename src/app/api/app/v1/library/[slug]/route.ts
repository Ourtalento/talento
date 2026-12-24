import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { findPublishedItem, ownedItemIds, toAppLibraryItem } from "../../../../../../lib/catalogue/library";
import { ratingSummary } from "../../../../../../lib/catalogue/reviews";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const item = await findPublishedItem(slug);
    const owned = (await ownedItemIds(viewer.id)).has(String(item._id));
    const rating = (await ratingSummary("library", [item._id])).get(String(item._id)) ?? { average: 0, count: 0 };
    return ok({ item: { ...toAppLibraryItem(item, viewer, owned), rating } });
  } catch (error) {
    return catalogueAppError(error);
  }
}
