import { requireCatalogueTeam } from "../../../../../lib/catalogue/admin";
import { catalogueTeamError } from "../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../lib/coaching";
import { fail, ok } from "../../../../../lib/http";
import { MediaError, storeImage } from "../../../../../lib/media-storage";

const FOLDERS = ["covers", "events", "thumbnails", "announcements", "stickers"];

/** Uploads one picture for the catalogue (a Library cover, video thumbnail or event cover). */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return fail("Choose a picture to upload.");
    const folder = String(form?.get("folder") ?? "covers");
    const stored = await storeImage(file, FOLDERS.includes(folder) ? folder : "covers");
    return ok({ url: stored.url });
  } catch (error) {
    if (error instanceof MediaError) return fail(error.message, error.status);
    return catalogueTeamError(error);
  }
}
