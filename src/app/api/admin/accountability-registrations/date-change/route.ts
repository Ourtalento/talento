import { connectToDatabase } from "../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { sendAccountabilityWorkshopDateChangeEmail } from "../../../../../lib/mailer";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { AccountabilityRegistration } from "../../../../../models/AccountabilityRegistration";

export const maxDuration = 300;

// Confirmation emails sent before this time said 20 November. Anyone
// confirmed after it already received the new date (27 November).
const DATE_CHANGED_AT = new Date("2026-11-17T16:00:00+01:00");
const BATCH_SIZE = 50;
const LEASE_MS = 2 * 60 * 1000;

function needsUpdate(now = new Date()) {
  return {
    confirmationEmailSentAt: { $ne: null, $lt: DATE_CHANGED_AT },
    dateChangeEmailSentAt: null,
    $or: [{ dateChangeLeaseUntil: null }, { dateChangeLeaseUntil: { $lt: now } }],
  };
}

export async function GET() {
  try {
    await requireAdminUser();
    await connectToDatabase();
    const [pending, sent] = await Promise.all([
      AccountabilityRegistration.countDocuments(needsUpdate()),
      AccountabilityRegistration.countDocuments({ dateChangeEmailSentAt: { $ne: null } }),
    ]);
    return ok({ pending, sent });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    if (error instanceof Error && error.message === "Forbidden") return fail("Forbidden", 403);
    return handleRouteError(error);
  }
}

// Sends the date-change email to one batch of earlier registrants. Each person
// is claimed before sending, so double clicks never email anyone twice. The
// admin panel calls this repeatedly until `remaining` is 0.
export async function POST() {
  try {
    await requireAdminUser();
    await connectToDatabase();

    let sent = 0;
    const failures: string[] = [];

    for (let index = 0; index < BATCH_SIZE; index += 1) {
      const now = new Date();
      const leaseUntil = new Date(now.getTime() + LEASE_MS);
      const registration = await AccountabilityRegistration.findOneAndUpdate(
        { ...needsUpdate(now), email: { $nin: failures } },
        { $set: { dateChangeLeaseUntil: leaseUntil } },
        { new: true, sort: { createdAt: 1 } }
      );
      if (!registration) break;

      try {
        await sendAccountabilityWorkshopDateChangeEmail({
          email: registration.email,
          firstName: registration.name.split(/\s+/)[0],
        });
        await AccountabilityRegistration.updateOne(
          { _id: registration._id },
          { $set: { dateChangeEmailSentAt: new Date(), dateChangeLeaseUntil: null } }
        );
        sent += 1;
      } catch (error) {
        console.error(`Date change email failed for ${registration.email}`, error);
        await AccountabilityRegistration.updateOne(
          { _id: registration._id },
          { $set: { dateChangeLeaseUntil: null } }
        );
        failures.push(registration.email);
      }
    }

    const remaining = await AccountabilityRegistration.countDocuments(needsUpdate());
    return ok({ sent, failed: failures.length, failures, remaining });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    if (error instanceof Error && error.message === "Forbidden") return fail("Forbidden", 403);
    return handleRouteError(error);
  }
}
