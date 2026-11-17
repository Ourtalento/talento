import { connectToDatabase } from "../../../../../../lib/db";
import { ExchangeRateUnavailableError } from "../../../../../../lib/exchange-rates";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import {
  initializePaystackPayment,
  isPaystackEnabled,
} from "../../../../../../lib/paystack";
import {
  getSelectedPlanType,
  hasActivePaidAccess,
  resolvePaystackBillablePlan,
} from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { isInRenewalWindow } from "../../../../../../lib/subscriptions";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);
    // Active members can renew early once they are inside the renewal window.
    // The new period is added to the end of the current one.
    if (hasActivePaidAccess(user) && !isInRenewalWindow(user)) {
      return ok({ alreadyPaid: true });
    }
    if (!isPaystackEnabled()) {
      return fail("Manual payment is currently required.", 503, {
        manualPaymentRequired: true,
      });
    }

    const planType = getSelectedPlanType(user);
    if (!planType) return fail("Selected plan cannot be paid for.", 400);

    const billable = await resolvePaystackBillablePlan(user);
    if (!billable.chargeAmount || billable.chargeAmount <= 0) {
      return fail("Selected program cannot be paid for.", 400);
    }

    const origin = new URL(request.url).origin;
    const reference = `Ourtalento-${user._id}-${Date.now()}`;
    const payment = await initializePaystackPayment({
      email: user.email,
      amount: billable.chargeAmount,
      currency: billable.chargeCurrency,
      reference,
      callbackUrl: `${origin}/dashboard?payment_reference=${reference}`,
      metadata: {
        userId: user._id.toString(),
        program: planType,
        planType,
        currency: billable.chargeCurrency,
        amount: String(billable.chargeAmount),
        displayCurrency: billable.displayCurrency,
        displayAmount: String(billable.displayAmount),
        selectedCountry: billable.country,
        subscriptionStage: user.subscriptionStage ?? "initial_3_months",
        ...(billable.exchangeRate
          ? {
              exchangeRate: String(billable.exchangeRate),
              exchangeRateSource: billable.exchangeRateSource ?? "",
              exchangeRateFetchedAt: billable.exchangeRateFetchedAt ?? "",
            }
          : {}),
      },
    });

    return ok({
      ...payment,
      displayAmount: billable.displayAmount,
      displayCurrency: billable.displayCurrency,
      chargeAmount: billable.chargeAmount,
      chargeCurrency: billable.chargeCurrency,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Paystack is not configured.") {
        return fail("Paystack is not configured.", 503);
      }
    }

    if (error instanceof ExchangeRateUnavailableError) {
      return fail(
        "Payments are temporarily unavailable while exchange rates are refreshed. Please try again shortly.",
        503,
        { exchangeRateUnavailable: true }
      );
    }

    return handleRouteError(error);
  }
}
