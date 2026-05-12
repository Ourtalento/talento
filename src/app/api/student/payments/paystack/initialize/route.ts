import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import {
  initializePaystackPayment,
  isPaystackEnabled,
} from "../../../../../../lib/paystack";
import {
  PROGRAM_MAP,
  getProgramPriceForCountry,
  isFreeProgram,
} from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);
    if (user.paymentStatus) return ok({ alreadyPaid: true });
    if (isFreeProgram(user.program, user.country)) {
      return ok({ alreadyPaid: true, freePlan: true });
    }
    if (!isPaystackEnabled()) {
      return fail("Manual payment is currently required.", 503, {
        manualPaymentRequired: true,
      });
    }

    const program = PROGRAM_MAP[user.program as keyof typeof PROGRAM_MAP];
    const pricing = getProgramPriceForCountry(program.code, user.country);
    if (!pricing || pricing.amount <= 0) {
      return fail("Selected program cannot be paid for.", 400);
    }

    const origin = new URL(request.url).origin;
    const reference = `talento-${user._id}-${Date.now()}`;
    const payment = await initializePaystackPayment({
      email: user.email,
      amount: pricing.amount,
      currency: pricing.currency,
      reference,
      callbackUrl: `${origin}/dashboard?payment_reference=${reference}`,
      metadata: {
        userId: user._id.toString(),
        program: program.code,
        currency: pricing.currency,
      },
    });

    return ok(payment);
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
