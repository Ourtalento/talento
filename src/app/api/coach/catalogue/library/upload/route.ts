import { requireCatalogueTeam } from "../../../../../../lib/catalogue/admin";
import { CatalogueError } from "../../../../../../lib/catalogue/common";
import { catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { libraryUploadTicket } from "../../../../../../lib/catalogue/library";
import { readJson } from "../../../../../../lib/app-http";
import { isS3Configured, isStreamConfigured } from "../../../../../../lib/bunny-large";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { isProofStorageConfigured } from "../../../../../../lib/proof-storage";

/** A ticket to upload one Library file straight from the browser. Send { name, type } of the file. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const body = await readJson(request).catch(() => ({}));
    if (!isProofStorageConfigured() && !isStreamConfigured() && !isS3Configured()) {
      throw new CatalogueError("File storage isn’t set up. Paste a link instead.", 503);
    }
    return ok(await libraryUploadTicket(body));
  } catch (error) {
    return catalogueTeamError(error);
  }
}
