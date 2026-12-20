import { setPromoActive } from "../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";

/** Turns a promo code on or off: { active }. */
export async function PATCH(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const coach = await requireCoach();
    const { code } = await params;
    const promo = await setPromoActive(coach, code, (await body(request)).active === true);
    return ok({ code: promo.code, active: promo.active });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
