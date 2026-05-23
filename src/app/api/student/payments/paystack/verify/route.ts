import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import { sendPaymentConfirmationEmail } from "../../../../../../lib/mailer";
import { verifyPaystackPayment } from "../../../../../../lib/paystack";
import {
  buildPaymentActivation,
  getPaystackBillablePlan,
  getSelectedPlanType,
} from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { User } from "../../../../../../models/User";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const body = await request.json();
    const reference = String(body.reference ?? "").trim();
    if (!reference) return fail("Payment reference is required.");

    const transaction = await verifyPaystackPayment(reference);
    const metadataUserId = transaction.metadata?.userId;
    const metadataPlanType = transaction.metadata?.planType ?? transaction.metadata?.program;
    const email = transaction.customer?.email?.toLowerCase();
    const matchesUser =
      metadataUserId === user._id.toString() || email === user.email.toLowerCase();
    const planType = getSelectedPlanType(user);
    const expectedPricing = getPaystackBillablePlan(user);
    const amountMatches =
      expectedPricing &&
      transaction.currency === expectedPricing.chargeCurrency &&
      transaction.amount === expectedPricing.chargeAmount * 100;

    if (
      transaction.status !== "success" ||
      !matchesUser ||
      metadataPlanType !== planType ||
      !amountMatches
    ) {
      return fail("Payment could not be verified.", 400);
    }

    await User.findByIdAndUpdate(user._id, buildPaymentActivation(user));

    const origin = new URL(request.url).origin;
    await sendPaymentConfirmationEmail({
      email: user.email,
      firstName: user.firstName,
      program: planType ?? "monthly",
      country: user.selectedCountry || user.country || "DEFAULT",
      dashboardUrl: `${origin}/dashboard`,
    });

    return ok({ paymentStatus: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Paystack is not configured.") {
        return fail("Paystack is not configured.", 503);
      }
    }

    return handleRouteError(error);
  }
}
