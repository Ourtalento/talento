import { requireCatalogueTeam } from "../../../../../../lib/catalogue/admin";
import { CatalogueError } from "../../../../../../lib/catalogue/common";
import { catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { signLibraryUpload } from "../../../../../../lib/catalogue/library";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { isProofStorageConfigured } from "../../../../../../lib/proof-storage";

/** A signature to upload one Library file straight to private storage. */
export async function POST() {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    if (!isProofStorageConfigured()) throw new CatalogueError("File storage isn’t set up. Paste a link instead.", 503);
    return ok(signLibraryUpload());
  } catch (error) {
    return catalogueTeamError(error);
  }
}
