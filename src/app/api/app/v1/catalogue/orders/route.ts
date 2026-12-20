import { toAppCatalogueOrder, type CatalogueOrderInput } from "../../../../../../lib/catalogue/checkout";
import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { Order } from "../../../../../../models/Order";

export const dynamic = "force-dynamic";

/** The person's merch, ticket and Library orders, newest first. Unpaid baskets are left out. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    const orders = await Order.find({ userId: viewer.id, offer: "catalogue", status: { $in: ["paid", "refunded"] } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean<CatalogueOrderInput[]>();
    return ok({ orders: orders.map(toAppCatalogueOrder) });
  } catch (error) {
    return catalogueAppError(error);
  }
}
