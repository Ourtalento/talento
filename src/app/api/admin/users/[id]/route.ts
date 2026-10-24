import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { sendPaymentConfirmationEmailIfNeeded } from "../../../../../lib/payment-confirmation";
import { hashPassword } from "../../../../../lib/password";
import {
  buildPaymentActivation,
  getPlanConfig,
  isPlanType,
} from "../../../../../lib/programs";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { sanitizeUser } from "../../../../../lib/users";
import { User } from "../../../../../models/User";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;
    const body = await request.json();

    const user = await User.findById(id);
    if (!user) {
      return fail("User not found.", 404);
    }
    const wasPaymentActive = Boolean(user.paymentStatus);

    const updates = [
      "firstName",
      "lastName",
      "phone",
      "country",
      "state",
      "occupation",
      "referral",
      "about",
    ] as const;

    for (const key of updates) {
      if (key in body) {
        user[key] = String(body[key] ?? "").trim();
      }
    }

    if ("program" in body) {
      const planType = String(body.program ?? "").trim();
      if (!isPlanType(planType)) return fail("Selected plan is invalid.");
      const selectedCountry = String(body.selectedCountry || body.country || user.country || "DEFAULT").trim();
      const plan = getPlanConfig(planType, selectedCountry);
      if (!plan) return fail("Selected plan is invalid.");
      user.program = planType;
      user.selectedPlanType = planType;
      user.selectedCurrency = plan.currency;
      user.selectedCountry = selectedCountry;
      user.selectedAmount = plan.initialAmount;
      user.selectedInitialAmount = plan.initialAmount;
      user.selectedRenewalAmount = plan.renewalAmount;
      user.billingCycle = planType;
      user.initialAccessMonths = plan.initialCycleMonths;
      user.monthlySubscriptionAmount = plan.renewalAmount;
      user.subscriptionStage = user.subscriptionStage ?? "initial_3_months";
      if (!user.paymentStatus) user.accessStatus = "overview_only";
    }

    if ("emailVerified" in body) {
      user.emailVerified = Boolean(body.emailVerified);
    }

    if ("paymentStatus" in body) {
      const nextPaymentStatus = Boolean(body.paymentStatus);
      if (nextPaymentStatus) {
        user.set(buildPaymentActivation(user));
      } else {
        user.paymentStatus = false;
        user.accessStatus = "overview_only";
        user.paymentConfirmationEmailSent = false;
        user.lastPaymentConfirmationEmailSentAt = null;
      }
    }

    if (body.password) {
      user.passwordHash = await hashPassword(String(body.password));
    }

    await user.save();

    let paymentConfirmationEmailFailed = false;
    if ("paymentStatus" in body && Boolean(body.paymentStatus) && !wasPaymentActive) {
      const origin = new URL(request.url).origin;
      const emailResult = await sendPaymentConfirmationEmailIfNeeded({
        user,
        dashboardUrl: `${origin}/dashboard`,
      });
      paymentConfirmationEmailFailed = Boolean(emailResult.error);
    }

    return ok({ user: sanitizeUser(user.toObject()), paymentConfirmationEmailFailed });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const user = await User.findById(id);
    if (!user) {
      return fail("User not found.", 404);
    }

    await user.deleteOne();
    return ok({ deleted: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
