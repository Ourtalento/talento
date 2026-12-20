import { saveLibraryItem } from "../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";

/** Edits a Library item. */
export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const item = await saveLibraryItem(coach, await body(request), slug);
    return ok({ slug: item.slug });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
