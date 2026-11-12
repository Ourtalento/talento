import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import { sendPaymentConfirmationEmailIfNeeded } from "../../../../../../lib/payment-confirmation";
import { hasActivePaidAccess } from "../../../../../../lib/programs";
import { requireAdminUser } from "../../../../../../lib/server-auth";
import { User } from "../../../../../../models/User";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const user = await User.findById(id);
    if (!user || user.role !== "student") {
      return fail("Student not found.", 404);
    }

    if (!hasActivePaidAccess(user)) {
      return fail("Mark this student as paid before sending the payment email.", 400);
    }

    // Manual resend: always send, even if an earlier email was recorded as sent.
    user.paymentConfirmationEmailSent = false;
    const origin = new URL(request.url).origin;
    const result = await sendPaymentConfirmationEmailIfNeeded({
      user,
      dashboardUrl: `${origin}/dashboard`,
    });

    if (result.error) {
      return fail(
        "The email could not be sent. Check the mail server settings and try again.",
        502
      );
    }

    return ok({ sent: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
