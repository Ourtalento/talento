import { saveProduct } from "../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";

/** Adds a product. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const product = await saveProduct(coach, await body(request));
    return ok({ slug: product.slug }, 201);
  } catch (error) {
    return catalogueTeamError(error);
  }
}
