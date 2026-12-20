import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { findPublishedProduct, toAppProduct } from "../../../../../../lib/catalogue/products";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await appViewer(request);
    const { slug } = await params;
    return ok({ product: toAppProduct(await findPublishedProduct(slug)) });
  } catch (error) {
    return catalogueAppError(error);
  }
}
