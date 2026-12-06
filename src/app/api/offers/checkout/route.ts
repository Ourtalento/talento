import {
  createPendingOrder,
  isCheckoutOffer,
  isEngagementPlan,
  quoteCheckout,
} from "../../../../lib/consulting";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { initializePaystackPayment, isPaystackEnabled } from "../../../../lib/paystack";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { Order } from "../../../../models/Order";

export async function POST(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);
    if (!user.emailVerified) return fail("Verify your email before paying.", 403);

    const body = await request.json().catch(() => ({}));
    const offer = body.offer;
    const plan = body.plan ?? "full";
    if (!isCheckoutOffer(offer) || !isEngagementPlan(plan)) {
      return fail("Choose a valid offer and plan.");
    }

    if (!isPaystackEnabled() || !process.env.PAYSTACK_SECRET_KEY) {
      return fail("Online payment is unavailable right now. Contact us to pay.", 503);
    }

    const userId = String(user._id);
    const quote = await quoteCheckout({ userId, offer, plan });
    if (!quote.ok) return fail(quote.message, quote.status);

    const order = await createPendingOrder(userId, quote);
    const origin = new URL(request.url).origin;

    try {
      const payment = await initializePaystackPayment({
        email: user.email,
        amount: order.amount,
        currency: "NGN",
        reference: order.reference,
        callbackUrl: `${origin}/checkout/complete?reference=${encodeURIComponent(order.reference)}`,
        metadata: {
          kind: "offer",
          orderId: String(order._id),
          engagementId: order.engagementId ? String(order.engagementId) : "",
          userId,
          offer,
          plan: quote.plan,
          instalment: String(quote.instalmentNumber),
          amount: String(order.amount),
        },
      });

      return ok({
        authorizationUrl: payment.authorization_url,
        reference: order.reference,
        amount: order.amount,
      });
    } catch (paystackError) {
      await Order.updateOne({ _id: order._id }, { $set: { status: "failed" } });
      throw paystackError;
    }
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    return handleRouteError(error);
  }
}
