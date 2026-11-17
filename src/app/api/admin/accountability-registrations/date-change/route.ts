import { connectToDatabase } from "../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { sendAccountabilityWorkshopDateChangeEmail } from "../../../../../lib/mailer";
import { createRegistrantEmailBatch, firstName } from "../../../../../lib/registrant-email-batch";
import { requireAdminUser } from "../../../../../lib/server-auth";

export const maxDuration = 300;

// Confirmation emails sent before this time said 20 November. Anyone
// confirmed after it already received the new date (27 November).
const DATE_CHANGED_AT = new Date("2026-11-17T16:00:00+01:00");

const batch = createRegistrantEmailBatch({
  audience: { confirmationEmailSentAt: { $ne: null, $lt: DATE_CHANGED_AT } },
  sentField: "dateChangeEmailSentAt",
  leaseField: "dateChangeLeaseUntil",
  send: (registrant) =>
    sendAccountabilityWorkshopDateChangeEmail({
      email: registrant.email,
      firstName: firstName(registrant.name),
    }),
});

function authError(error: unknown) {
  if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
  if (error instanceof Error && error.message === "Forbidden") return fail("Forbidden", 403);
  return handleRouteError(error);
}

export async function GET() {
  try {
    await requireAdminUser();
    await connectToDatabase();
    return ok(await batch.status());
  } catch (error) {
    return authError(error);
  }
}

export async function POST() {
  try {
    await requireAdminUser();
    await connectToDatabase();
    return ok(await batch.sendBatch());
  } catch (error) {
    return authError(error);
  }
}
