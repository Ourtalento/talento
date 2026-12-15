import {
  createPendingOrder,
  isCheckoutOffer,
  isEngagementPlan,
  quoteCheckout,
} from "../../../../lib/consulting";
import {
  buildManualPaymentWhatsappUrl,
  getTeamNotificationEmail,
} from "../../../../lib/guest-checkout";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { sendManualPaymentRequestEmail } from "../../../../lib/mailer";
import { getOffer } from "../../../../lib/offers";
import { getBuyerCurrencyFromRequest } from "../../../../lib/offer-currency";
import { getSiteUrl } from "../../../../lib/subscriptions";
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
    const method = body.method === "manual" ? "manual" : "paystack";
    if (!isCheckoutOffer(offer) || !isEngagementPlan(plan)) {
      return fail("Choose a valid offer and plan.");
    }
    if (method === "manual" && offer !== "brand_build") {
      return fail("Manual payment is only available for Brand Build.");
    }

    if (method === "paystack" && (!isPaystackEnabled() || !process.env.PAYSTACK_SECRET_KEY)) {
      return fail("Online payment is unavailable right now. Contact us to pay.", 503);
    }

    const userId = String(user._id);
    const quote = await quoteCheckout({ userId, offer, currency: getBuyerCurrencyFromRequest(request), plan });
    if (!quote.ok) return fail(quote.message, quote.status);
    if (method === "manual" && quote.currency !== "NGN") {
      return fail("Manual payment is only available in naira. Pay online with Paystack.");
    }

    const order = await createPendingOrder(userId, quote, { method });

    if (method === "manual") {
      const name = `${user.firstName} ${user.lastName}`.trim();
      try {
        await sendManualPaymentRequestEmail({
          to: getTeamNotificationEmail(),
          clientName: name,
          clientEmail: user.email,
          clientPhone: user.phone ?? "",
          offerName: getOffer(offer).name,
          amount: order.amount,
          reference: order.reference,
          reviewUrl: `${getSiteUrl()}/coach/payments`,
        });
      } catch (mailError) {
        console.error("Failed to notify the team about a manual payment", mailError);
      }
      return ok({
        method,
        reference: order.reference,
        amount: order.amount,
        whatsappUrl: buildManualPaymentWhatsappUrl({
          offer,
          plan: quote.plan,
          amount: order.amount,
          name,
          email: user.email,
          phone: user.phone ?? "",
          reference: order.reference,
        }),
      });
    }
    const origin = new URL(request.url).origin;

    try {
      const payment = await initializePaystackPayment({
        email: user.email,
        amount: order.amount,
        currency: quote.currency,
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
          currency: quote.currency,
        },
      });

      return ok({
        authorizationUrl: payment.authorization_url,
        reference: order.reference,
        amount: order.amount,
        currency: quote.currency,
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
