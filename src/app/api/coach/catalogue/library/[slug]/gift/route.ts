import { giftLibraryItem } from "../../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";

/** Gives someone a paid Library item: { email }. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    await giftLibraryItem(coach, slug, String((await body(request)).email ?? ""));
    return ok({ gifted: true });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
