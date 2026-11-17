import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import {
  applyMembershipPayment,
  sendPaymentConfirmationEmailIfNeeded,
} from "../../../../../../lib/payment-confirmation";
import { verifyPaystackPayment } from "../../../../../../lib/paystack";
import { verifyPaystackTransaction } from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";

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
    const email = transaction.customer?.email?.toLowerCase();
    const matchesUser =
      metadataUserId === user._id.toString() || email === user.email.toLowerCase();
    const paymentValid = verifyPaystackTransaction(transaction, user);

    if (transaction.status !== "success" || !matchesUser || !paymentValid) {
      return fail("Payment could not be verified.", 400);
    }

    const applied = await applyMembershipPayment({
      userId: user._id.toString(),
      reference,
      paidAt: transaction.paid_at,
    });
    if (!applied) return fail("Payment could not be verified.", 400);

    const origin = new URL(request.url).origin;
    const emailResult = await sendPaymentConfirmationEmailIfNeeded({
      user: applied.user,
      dashboardUrl: `${origin}/dashboard`,
      renewal: applied.renewal,
    });

    return ok({
      paymentStatus: true,
      paymentConfirmationEmailSent: applied.user.paymentConfirmationEmailSent ?? false,
      paymentConfirmationEmailAttempted: !emailResult.skipped,
    });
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
