import { saveLibraryItem } from "../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";

/** Adds a Library item. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const item = await saveLibraryItem(coach, await body(request));
    return ok({ slug: item.slug }, 201);
  } catch (error) {
    return catalogueTeamError(error);
  }
}
