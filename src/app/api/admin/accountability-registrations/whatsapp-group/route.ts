import { connectToDatabase } from "../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { sendAccountabilityWorkshopWhatsappEmail } from "../../../../../lib/mailer";
import { createRegistrantEmailBatch, firstName } from "../../../../../lib/registrant-email-batch";
import { requireAdminUser } from "../../../../../lib/server-auth";

export const maxDuration = 300;

// Everyone whose confirmation email went out without the WhatsApp group link.
// Confirmations sent from now on include the link and set
// confirmationIncludedWhatsappLink, so those registrants are skipped.
const batch = createRegistrantEmailBatch({
  audience: {
    confirmationEmailSentAt: { $ne: null },
    confirmationIncludedWhatsappLink: { $ne: true },
  },
  sentField: "whatsappGroupEmailSentAt",
  leaseField: "whatsappGroupLeaseUntil",
  send: (registrant) =>
    sendAccountabilityWorkshopWhatsappEmail({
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
