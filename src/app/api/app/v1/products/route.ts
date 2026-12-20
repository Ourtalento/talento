import { releaseExpiredHolds } from "../../../../../lib/catalogue/checkout";
import { catalogueAppError } from "../../../../../lib/catalogue/http";
import { toAppProduct, type ProductLike } from "../../../../../lib/catalogue/products";
import { appViewer } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { Product } from "../../../../../models/Product";

export const dynamic = "force-dynamic";

/** The merch store. */
export async function GET(request: Request) {
  try {
    await appViewer(request);
    // Put back stock from baskets abandoned more than 30 minutes ago.
    await releaseExpiredHolds();
    const products = await Product.find({ published: true }).sort({ position: 1, createdAt: -1 }).limit(200).lean<ProductLike[]>();
    return ok({ products: products.map(toAppProduct) });
  } catch (error) {
    return catalogueAppError(error);
  }
}
