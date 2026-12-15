import { isCheckoutOffer, isEngagementPlan, quoteCheckout } from "../../../../lib/consulting";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { getBuyerCurrencyFromRequest } from "../../../../lib/offer-currency";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const params = new URL(request.url).searchParams;
    const offer = params.get("offer");
    const plan = params.get("plan") ?? "full";
    if (!isCheckoutOffer(offer) || !isEngagementPlan(plan)) {
      return fail("Choose a valid offer and plan.");
    }

    const quote = await quoteCheckout({
      userId: String(user._id),
      offer,
      plan,
      currency: getBuyerCurrencyFromRequest(request),
    });
    if (!quote.ok) return fail(quote.message, quote.status);
    return ok(quote);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    return handleRouteError(error);
  }
}
