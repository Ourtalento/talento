import { connectToDatabase } from "../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { AccountabilityRegistration } from "../../../../models/AccountabilityRegistration";

export async function GET() {
  try {
    await requireAdminUser();
    await connectToDatabase();
    const registrations = await AccountabilityRegistration.find({})
      .select("name phone email occupation createdAt confirmationEmailSentAt dateChangeEmailSentAt whatsappGroupEmailSentAt confirmationIncludedWhatsappLink")
      .sort({ createdAt: -1 }).lean();
    return ok({ registrations });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    if (error instanceof Error && error.message === "Forbidden") return fail("Forbidden", 403);
    return handleRouteError(error);
  }
}
