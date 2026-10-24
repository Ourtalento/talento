import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendGrowthEmail } from "../../../../lib/mailer";
import { requireAdminUser } from "../../../../lib/server-auth";
import { User } from "../../../../models/User";

type Recipient = {
  email: string;
  firstName: string;
};

const RECIPIENT_SCOPES = ["all", "paid", "unpaid", "single"] as const;
type RecipientScope = (typeof RECIPIENT_SCOPES)[number];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isRecipientScope(value: unknown): value is RecipientScope {
  return RECIPIENT_SCOPES.includes(value as RecipientScope);
}

// A student counts as paid only while their paid access is still running, so
// "paid" and "unpaid" together always cover every student.
function activePaidFilter() {
  return {
    paymentStatus: true,
    accessStatus: "active",
    accessEndDate: { $gt: new Date() },
  };
}

function recipientFilterFor(scope: Exclude<RecipientScope, "single">) {
  const base = { role: "student", email: { $ne: "" } };

  if (scope === "paid") return { ...base, ...activePaidFilter() };
  if (scope === "unpaid") return { ...base, $nor: [activePaidFilter()] };
  return base;
}

const EMPTY_AUDIENCE_MESSAGES: Record<Exclude<RecipientScope, "single">, string> = {
  all: "No student users were found.",
  paid: "No active paid student users were found.",
  unpaid: "No unpaid student users were found.",
};

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const subject = String(body.subject ?? "").trim();
    const message = String(body.message ?? "").trim();
    const recipientScope = body.recipientScope ?? "paid";

    if (!isRecipientScope(recipientScope)) {
      return fail("Choose who should receive this newsletter.");
    }

    if (!subject || !message) {
      return fail("Subject and message are required.");
    }

    let recipients: Recipient[];

    if (recipientScope === "single") {
      const recipientEmail = String(body.recipientEmail ?? "").trim().toLowerCase();
      if (!EMAIL_PATTERN.test(recipientEmail)) {
        return fail("Enter a valid recipient email address.");
      }

      recipients = [{ email: recipientEmail, firstName: "" }];
    } else {
      recipients = await User.find(recipientFilterFor(recipientScope))
        .select("email firstName")
        .lean<Recipient[]>();

      if (!recipients.length) {
        return fail(EMPTY_AUDIENCE_MESSAGES[recipientScope], 404);
      }
    }

    const uniqueRecipients = Array.from(
      new Map(
        recipients
          .filter((recipient) => recipient.email)
          .map((recipient) => [recipient.email.toLowerCase(), recipient])
      ).values()
    );

    if (!uniqueRecipients.length) {
      return fail("No student users with email addresses were found.", 404);
    }

    const failures: string[] = [];

    for (const recipient of uniqueRecipients) {
      try {
        await sendGrowthEmail({
          email: recipient.email,
          subject,
          message,
        });
      } catch (mailError) {
        console.error(`Failed to send growth email to ${recipient.email}`, mailError);
        failures.push(recipient.email);
      }
    }

    return ok({
      recipientScope,
      attempted: uniqueRecipients.length,
      sent: uniqueRecipients.length - failures.length,
      failed: failures.length,
      failures,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
