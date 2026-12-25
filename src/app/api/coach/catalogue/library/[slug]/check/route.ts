import { requireCatalogueTeam } from "../../../../../../../lib/catalogue/admin";
import { catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { CatalogueError } from "../../../../../../../lib/catalogue/common";
import { requireCoach } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";
import { checkItemPlayback } from "../../../../../../../lib/media-check";
import { LibraryItem } from "../../../../../../../models/LibraryItem";

export const dynamic = "force-dynamic";

/** Tries the item's video, audio and lesson files the way the app would and says where each breaks. Admins and the lead coach. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const item = await LibraryItem.findOne({ slug: (await params).slug }, { file: 1, audio: 1, lessons: 1 }).lean();
    if (!item) throw new CatalogueError("Not found.", 404);
    return ok({ files: await checkItemPlayback(item as Parameters<typeof checkItemPlayback>[0]) });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
