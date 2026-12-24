import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { toAppOrder } from "../../../../../lib/app-orders";
import { pricingCountry } from "../../../../../lib/app-users";
import { createPendingOrder, quoteCheckout } from "../../../../../lib/consulting";
import { ok } from "../../../../../lib/http";
import { safeAppReturnUrl } from "../../../../../lib/app-return-url";
import { currencyForCountry } from "../../../../../lib/offer-currency";
import { convertInternationalPriceToNgn } from "../../../../../lib/exchange-rates";
import { PLANS, isEuroCountry } from "../../../../../lib/programs";
import { initializePaystackPayment, isPaystackEnabled } from "../../../../../lib/paystack";
import { Order } from "../../../../../models/Order";

export const dynamic = "force-dynamic";

/** Where Paystack sends the person after paying; that page hands them back to the app. */
const RETURN_PATH = "/api/app/v1/checkout/return";

/**
 * Starts a Paystack payment for Growth Circle: a month, or a year at 15% off
 * (`cycle: "yearly"`). Spain and the euro area pay the euro price, charged in
 * naira at today's rate. The price comes from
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
    const country = pricingCountry(request, user.country);
    const currency = isEuroCountry(country) ? "NGN" : currencyForCountry(country);
    const cycle = body.cycle ?? "monthly";
    if (cycle !== "monthly" && cycle !== "yearly") throw new AppApiError("Choose monthly or yearly.", 400);
    const quote = await quoteCheckout({ userId, offer, plan: "full", currency, circleCycle: cycle });
    if (!quote.ok) throw new AppApiError(quote.message, quote.status);

    // Spain and the euro area: priced in euros (as on the website), charged in
    // naira at today's rate, since Paystack charges naira.
    let euro: { amount: number; rate: number } | null = null;
    if (isEuroCountry(country)) {
      const eurAmount = PLANS.EUR[cycle].initialAmount;
      try {
        const converted = await convertInternationalPriceToNgn(eurAmount, "EUR");
        quote.currency = "NGN";
        quote.amount = converted.chargeAmount;
        quote.listPrice = converted.chargeAmount;
        quote.totalPrice = converted.chargeAmount;
        euro = { amount: eurAmount, rate: converted.exchangeRate };
      } catch {
        throw new AppApiError("Couldn’t get today’s euro rate. Try again in a few minutes.", 503);
      }
    }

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
          cycle,
          instalment: String(quote.instalmentNumber),
          amount: String(order.amount),
          currency: quote.currency,
          ...(euro ? { displayCurrency: "EUR", displayAmount: String(euro.amount), exchangeRate: String(euro.rate) } : {}),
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
