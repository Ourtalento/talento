import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import { recheckPaystackPayments } from "../../../../../../lib/payment-recheck";
import { requireAdminUser } from "../../../../../../lib/server-auth";

/** Ask Paystack about this person's payments and record any the site missed. */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const result = await recheckPaystackPayments(id);
    if (!result) return fail("Student not found.", 404);

    return ok(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
      if (error.message === "Paystack is not configured.") return fail(error.message, 503);
    }
    return handleRouteError(error);
  }
}
