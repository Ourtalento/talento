import { AppApiError } from "../../../../../../lib/app-auth";
import { readJson } from "../../../../../../lib/app-http";
import { safeAppReturnUrl } from "../../../../../../lib/app-return-url";
import { applyCataloguePaid, createCatalogueOrder, quoteBasket, releaseHold, toAppCatalogueOrder, type BasketInput, type CatalogueOrderInput } from "../../../../../../lib/catalogue/checkout";
import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { initializePaystackPayment, isPaystackEnabled } from "../../../../../../lib/paystack";
import { Order } from "../../../../../../models/Order";

export const dynamic = "force-dynamic";

const RETURN_PATH = "/api/app/v1/checkout/return";

/**
 * Pays for a basket: merch, one event ticket or one Library item. Holds the
 * stock or place, saves a pending order and returns the Paystack link. A basket
 * that comes to nothing (e.g. a full promo discount) is confirmed straight away.
 */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    const user = viewer.user as unknown as { email: string; emailVerified?: boolean };
    if (!user.emailVerified) throw new AppApiError("Confirm your email before paying.", 403);
    const body = (await readJson(request)) as BasketInput & { returnUrl?: string };

    const quote = await quoteBasket(viewer, body);
    if (quote.total > 0 && (!isPaystackEnabled() || !process.env.PAYSTACK_SECRET_KEY)) {
      throw new AppApiError("Paying online is unavailable right now. Try again later.", 503);
    }
    const order = await createCatalogueOrder(viewer.id, quote);

    if (quote.total === 0) {
      await applyCataloguePaid(order._id);
      const paid = await Order.findById(order._id).lean<CatalogueOrderInput>();
      return ok({ authorizationUrl: null, order: toAppCatalogueOrder(paid!) }, 201);
    }

    try {
      const origin = new URL(request.url).origin;
      const payment = await initializePaystackPayment({
        email: user.email,
        amount: order.amount,
        currency: "NGN",
        reference: order.reference,
        callbackUrl: `${origin}${RETURN_PATH}?${new URLSearchParams({ reference: order.reference, app: safeAppReturnUrl(body.returnUrl) })}`,
        metadata: {
          kind: "catalogue",
          source: "app",
          orderId: String(order._id),
          userId: viewer.id,
          amount: String(order.amount),
          currency: "NGN",
        },
      });
      return ok({ authorizationUrl: payment.authorization_url, order: toAppCatalogueOrder(order.toObject()) }, 201);
    } catch (paystackError) {
      await releaseHold(order._id);
      console.error("Paystack initialize failed", paystackError);
      throw new AppApiError("Couldn’t start the payment. Try again.", 502);
    }
  } catch (error) {
    return catalogueAppError(error);
  }
}
