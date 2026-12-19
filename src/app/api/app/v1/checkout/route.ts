import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { toAppOrder } from "../../../../../lib/app-orders";
import { pricingCountry } from "../../../../../lib/app-users";
import { createPendingOrder, quoteCheckout } from "../../../../../lib/consulting";
import { ok } from "../../../../../lib/http";
import { currencyForCountry } from "../../../../../lib/offer-currency";
import { initializePaystackPayment, isPaystackEnabled } from "../../../../../lib/paystack";
import { Order } from "../../../../../models/Order";

export const dynamic = "force-dynamic";

/** Where Paystack sends the person after paying; that page hands them back to the app. */
const RETURN_PATH = "/api/app/v1/checkout/return";

/**
 * The app's own link to come back to: ourtalento://… in a store build, exp://…
 * in Expo Go, or the local web preview. Anything else falls back to ourtalento://.
 */
function safeAppReturnUrl(value: unknown) {
  const url = typeof value === "string" ? value.trim() : "";
  if (/^(ourtalento|exps?):\/\//i.test(url)) return url;
  if (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) return url;
  return "ourtalento://payment-complete";
}

/**
 * Starts a Paystack payment for a month of Growth Circle. The price comes from
 * the website's own pricing, never from the phone. The app opens the returned
 * link; the Paystack webhook (or GET /orders/:reference) confirms the payment
 * and adds the month, exactly as for a website payment. Paying early adds the
 * month to the end of the current one.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);

    const offer = body.offer ?? "growth_circle";
    if (offer !== "growth_circle") throw new AppApiError("That can’t be bought in the app yet.", 400);
    if (user.role !== "student") throw new AppApiError("Team accounts don’t need a membership.", 403);
    if (!user.emailVerified) throw new AppApiError("Confirm your email before paying.", 403);
    if (!isPaystackEnabled() || !process.env.PAYSTACK_SECRET_KEY) {
      throw new AppApiError("Paying online is unavailable right now. Try again later.", 503);
    }

    const userId = String(user._id);
    const currency = currencyForCountry(pricingCountry(request, user.country));
    const quote = await quoteCheckout({ userId, offer, plan: "full", currency });
    if (!quote.ok) throw new AppApiError(quote.message, quote.status);

    const order = await createPendingOrder(userId, quote);
    const origin = new URL(request.url).origin;

    try {
      const payment = await initializePaystackPayment({
        email: user.email,
        amount: order.amount,
        currency: quote.currency,
        reference: order.reference,
        callbackUrl: `${origin}${RETURN_PATH}?${new URLSearchParams({
          reference: order.reference,
          app: safeAppReturnUrl(body.returnUrl),
        })}`,
        metadata: {
          kind: "offer",
          source: "app",
          orderId: String(order._id),
          engagementId: "",
          userId,
          offer,
          plan: quote.plan,
          instalment: String(quote.instalmentNumber),
          amount: String(order.amount),
          currency: quote.currency,
        },
      });

      return ok({ authorizationUrl: payment.authorization_url, order: toAppOrder(order.toObject()) }, 201);
    } catch (paystackError) {
      await Order.updateOne({ _id: order._id }, { $set: { status: "failed" } });
      console.error("Paystack initialize failed", paystackError);
      throw new AppApiError("Couldn’t start the payment. Try again.", 502);
    }
  } catch (error) {
    return handleAppError(error);
  }
}
