import { requireCatalogueTeam } from "../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { setReviewHidden } from "../../../../../../lib/catalogue/reviews";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { audit } from "../../../../../../lib/audit";

/** Hide a review from the app, or show it again: `{ hidden: boolean }`. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const { id } = await params;
    const hidden = (await body(request)).hidden === true;
    await setReviewHidden(id, hidden, coach._id);
    await audit({
      actor: coach,
      action: hidden ? "review.hide" : "review.show",
      category: "content",
      summary: hidden ? "Hid a review from the app" : "Showed a hidden review again",
      request,
      target: { type: "review", id },
    });
    return ok({ hidden });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
