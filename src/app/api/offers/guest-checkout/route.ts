import { connectToDatabase } from "../../../../lib/db";
import {
  createPendingOrder,
  isCheckoutOffer,
  isEngagementPlan,
  quoteCheckout,
} from "../../../../lib/consulting";
import {
  buildManualPaymentWhatsappUrl,
  createGuestToken,
  findOrCreateGuestBuyer,
  getTeamNotificationEmail,
  parseGuestDetails,
} from "../../../../lib/guest-checkout";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { sendManualPaymentRequestEmail } from "../../../../lib/mailer";
import { getOffer } from "../../../../lib/offers";
import { getBuyerCurrencyFromRequest } from "../../../../lib/offer-currency";
import { initializePaystackPayment, isPaystackEnabled } from "../../../../lib/paystack";
import { getSiteUrl } from "../../../../lib/subscriptions";
import { Order } from "../../../../models/Order";

/**
 * Checkout without an account: name, email and WhatsApp number, then pay.
 * The client sets a password later from the link in their receipt.
 */
export async function POST(request: Request) {
  try {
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

    const parsed = parseGuestDetails(body);
    if (!parsed.ok) return fail(parsed.message);
    const details = parsed.details;

    if (method === "paystack" && (!isPaystackEnabled() || !process.env.PAYSTACK_SECRET_KEY)) {
      return fail(
        offer === "brand_build"
          ? "Online payment is unavailable right now. Choose \"Pay manually\" to pay by transfer."
          : "Online payment is unavailable right now. Contact us to pay.",
        503
      );
    }

    await connectToDatabase();
    const effectivePlan = offer === "brand_build" ? plan : "full";
    const buyer = await findOrCreateGuestBuyer(details, offer, effectivePlan);
    if (!buyer.ok) return fail(buyer.message, buyer.status, { code: buyer.code });

    const userId = String(buyer.user._id);
    const quote = await quoteCheckout({ userId, offer, currency: getBuyerCurrencyFromRequest(request), plan: effectivePlan });
    if (!quote.ok) return fail(quote.message, quote.status);
    if (method === "manual" && quote.currency !== "NGN") {
      return fail("Manual payment is only available in naira. Pay online with Paystack.");
    }

    const guest = createGuestToken();
    const order = await createPendingOrder(userId, quote, { method, guestTokenHash: guest.hash });
    const name = `${buyer.user.firstName} ${buyer.user.lastName}`.trim();

    if (method === "manual") {
      try {
        await sendManualPaymentRequestEmail({
          to: getTeamNotificationEmail(),
          clientName: name,
          clientEmail: buyer.user.email,
          clientPhone: buyer.user.phone ?? "",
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
          email: buyer.user.email,
          phone: buyer.user.phone ?? "",
          reference: order.reference,
        }),
      });
    }

    const origin = new URL(request.url).origin;
    try {
      const payment = await initializePaystackPayment({
        email: buyer.user.email,
        amount: order.amount,
        currency: quote.currency,
        reference: order.reference,
        callbackUrl: `${origin}/checkout/complete?reference=${encodeURIComponent(order.reference)}&token=${encodeURIComponent(guest.token)}`,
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
          guest: "true",
        },
      });

      return ok({
        method,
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
    return handleRouteError(error);
  }
}
