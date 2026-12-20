import { saveProduct } from "../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";

/** Edits a product, its variants and stock. */
export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const product = await saveProduct(coach, await body(request), slug);
    return ok({ slug: product.slug });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
