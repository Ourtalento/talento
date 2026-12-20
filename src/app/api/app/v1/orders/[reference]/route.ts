import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { toAppOrder } from "../../../../../../lib/app-orders";
import { toAppUser } from "../../../../../../lib/app-users";
import { applyCataloguePayment, releaseHold } from "../../../../../../lib/catalogue/checkout";
import { applyOfferPayment } from "../../../../../../lib/consulting";
import { ok } from "../../../../../../lib/http";
import { sendOfferPaymentEmailIfNeeded } from "../../../../../../lib/offer-payments";
import { verifyPaystackPayment } from "../../../../../../lib/paystack";
import { Order } from "../../../../../../models/Order";
import { User } from "../../../../../../models/User";

export const dynamic = "force-dynamic";

/**
 * One order, checked with Paystack while it is still pending. The app calls
 * this when the person comes back from paying, so access is added straight
 * away even if Paystack's webhook is slow. Applying a payment happens once,
 * however many times this and the webhook run.
 */
export async function GET(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const user = await requireAppUser(request);
    const { reference } = await params;
    let order = await Order.findOne({ reference, userId: user._id });
    if (!order) throw new AppApiError("Payment not found.", 404);

    if (order.status === "pending" && order.method === "paystack" && order.amount > 0) {
      try {
        const transaction = await verifyPaystackPayment(reference);
        const catalogue = order.offer === "catalogue";
        if (transaction?.status === "success") {
          if (catalogue) await applyCataloguePayment(transaction);
          else {
            const result = await applyOfferPayment(transaction);
            if (result.ok) await sendOfferPaymentEmailIfNeeded(result);
          }
        } else if (transaction?.status === "failed") {
          if (catalogue) await releaseHold(order._id);
          else await Order.updateOne({ _id: order._id, status: "pending" }, { $set: { status: "failed" } });
        }
        // "abandoned" (and "ongoing") means Paystack hasn't been paid *yet*: the person
        // may have left to pay by bank transfer, USSD or their bank app, which takes
        // them out of the app. Keep the order pending so the payment still counts
        // when it arrives; holds expire on their own.
      } catch (error) {
        // Paystack unreachable: report it as still pending; the webhook will settle it.
        console.error("Paystack verify failed", error);
      }
      order = await Order.findById(order._id);
    }

    const fresh = await User.findById(user._id);
    return ok({
      order: toAppOrder(order.toObject()),
      user: fresh ? await toAppUser(fresh.toObject()) : null,
    });
  } catch (error) {
    return handleAppError(error);
  }
}
