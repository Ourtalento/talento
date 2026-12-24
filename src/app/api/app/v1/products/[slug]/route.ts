import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { findPublishedProduct, toAppProduct } from "../../../../../../lib/catalogue/products";
import { ratingSummary } from "../../../../../../lib/catalogue/reviews";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await appViewer(request);
    const { slug } = await params;
    const product = await findPublishedProduct(slug);
    const rating = (await ratingSummary("product", [product._id])).get(String(product._id)) ?? { average: 0, count: 0 };
    return ok({ product: { ...toAppProduct(product), rating } });
  } catch (error) {
    return catalogueAppError(error);
  }
}
