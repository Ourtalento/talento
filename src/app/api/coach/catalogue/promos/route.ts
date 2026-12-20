import { createPromo } from "../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";

/** Creates a merch promo code. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const promo = await createPromo(coach, await body(request));
    return ok({ code: promo.code }, 201);
  } catch (error) {
    return catalogueTeamError(error);
  }
}
