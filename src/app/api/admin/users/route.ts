import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { hashPassword } from "../../../../lib/password";
import { sendPaymentConfirmationEmailIfNeeded } from "../../../../lib/payment-confirmation";
import { buildPaymentActivation, getPlanConfig, isPlanType } from "../../../../lib/programs";
import { requireAdminUser } from "../../../../lib/server-auth";
import { sanitizeUser } from "../../../../lib/users";
import { User } from "../../../../models/User";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const users = await User.find({ role: "student" }).sort({ createdAt: -1 });
    return ok({ users: users.map((user) => sanitizeUser(user.toObject())) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email || !body.firstName || !body.lastName) {
      return fail("First name, last name, and email are required.");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return fail("An account with this email already exists.", 409);
    }

    const program = String(body.program ?? "monthly").trim();
    if (!isPlanType(program)) return fail("Selected plan is invalid.");
    const selectedCountry = String(body.selectedCountry || body.country || "DEFAULT").trim();
    const plan = getPlanConfig(program, selectedCountry);
    if (!plan) return fail("Selected plan is invalid.");
    const paymentStatus = Boolean(body.paymentStatus ?? false);
    const paymentActivation = paymentStatus
      ? buildPaymentActivation({
          selectedPlanType: program,
          selectedCountry,
          paidMonthsCount: 0,
          subscriptionStage: "initial_3_months",
        })
      : {};

    const user = await User.create({
      role: "student",
      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      email,
      passwordHash: await hashPassword(
        String(body.password ?? "Talento123!")
      ),
      phone: String(body.phone ?? "").trim(),
      country: String(body.country ?? "").trim(),
      state: String(body.state ?? "").trim(),
      program,
      selectedPlanType: program,
      selectedCurrency: plan.currency,
      selectedCountry,
      selectedAmount: plan.initialAmount,
      selectedInitialAmount: plan.initialAmount,
      selectedRenewalAmount: plan.renewalAmount,
      billingCycle: program,
      initialAccessMonths: plan.initialCycleMonths,
      paidMonthsCount: 0,
      monthlySubscriptionAmount: plan.renewalAmount,
      subscriptionStage: "initial_3_months",
      accessStatus: "overview_only",
      ...paymentActivation,
      occupation: String(body.occupation ?? "").trim(),
      referral: String(body.referral ?? "").trim(),
      about: String(body.about ?? "").trim(),
      emailVerified: Boolean(body.emailVerified ?? false),
      paymentStatus,
    });

    let paymentConfirmationEmailFailed = false;
    if (paymentStatus) {
      const origin = new URL(request.url).origin;
      const emailResult = await sendPaymentConfirmationEmailIfNeeded({
        user,
        dashboardUrl: `${origin}/dashboard`,
      });
      paymentConfirmationEmailFailed = Boolean(emailResult.error);
    }

    return ok(
      { user: sanitizeUser(user.toObject()), paymentConfirmationEmailFailed },
      201
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function DELETE() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const result = await User.deleteMany({ role: "student" });

    return ok({
      deleted: result.deletedCount ?? 0,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
