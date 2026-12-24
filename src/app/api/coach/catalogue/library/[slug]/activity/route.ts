import { requireCatalogueTeam } from "../../../../../../../lib/catalogue/admin";
import { catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { CatalogueError } from "../../../../../../../lib/catalogue/common";
import { adminItemActivity } from "../../../../../../../lib/catalogue/reviews";
import { requireCoach } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";
import { LibraryItem } from "../../../../../../../models/LibraryItem";

export const dynamic = "force-dynamic";

/** Everyone's reviews of it, hidden ones too, and who opened it. Admins and the lead coach. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const item = await LibraryItem.findOne({ slug: (await params).slug }, { _id: 1 }).lean<{ _id: unknown }>();
    if (!item) throw new CatalogueError("Not found.", 404);
    return ok(await adminItemActivity("library", String(item._id)));
  } catch (error) {
    return catalogueTeamError(error);
  }
}
