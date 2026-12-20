import { AppApiError } from "../../../../../../../lib/app-auth";
import { applyCataloguePayment, releaseHold, toAppCatalogueOrder } from "../../../../../../../lib/catalogue/checkout";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { verifyPaystackPayment } from "../../../../../../../lib/paystack";
import { Order } from "../../../../../../../models/Order";

export const dynamic = "force-dynamic";

/**
 * One catalogue order. While it is pending, checks with Paystack so a ticket
 * or Library item is handed out as soon as the person comes back, even if the
 * webhook is slow. An abandoned payment gives its held stock back.
 */
export async function GET(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { reference } = await params;
    let order = await Order.findOne({ reference, userId: viewer.id, offer: "catalogue" });
    if (!order) throw new AppApiError("Order not found.", 404);

    if (order.status === "pending" && order.amount > 0) {
      try {
        const transaction = await verifyPaystackPayment(reference);
        if (transaction?.status === "success") await applyCataloguePayment(transaction);
        else if (transaction?.status === "failed" || transaction?.status === "abandoned") await releaseHold(order._id);
      } catch (error) {
        console.error("Paystack verify failed", error);
      }
      order = await Order.findById(order._id);
    }
    return ok({ order: toAppCatalogueOrder(order.toObject()) });
  } catch (error) {
    return catalogueAppError(error);
  }
}
