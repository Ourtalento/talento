import { catalogueAppError } from "../../../../../lib/catalogue/http";
import { ownedItemIds, toAppLibraryItem, type LibraryItemLike } from "../../../../../lib/catalogue/library";
import { appViewer } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { LibraryItem } from "../../../../../models/LibraryItem";

export const dynamic = "force-dynamic";

/** Everything published in the Library, marked open or locked for the viewer. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    const [items, owned] = await Promise.all([
      LibraryItem.find({ published: true }).sort({ position: 1, createdAt: -1 }).limit(300).lean<LibraryItemLike[]>(),
      ownedItemIds(viewer.id),
    ]);
    return ok({ items: items.map((i) => toAppLibraryItem(i, viewer, owned.has(String(i._id)))), member: viewer.member });
  } catch (error) {
    return catalogueAppError(error);
  }
}
