import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendGrowthEmail } from "../../../../lib/mailer";
import { requireAdminUser } from "../../../../lib/server-auth";
import { User } from "../../../../models/User";

type Recipient = {
  email: string;
  firstName: string;
};

type RecipientScope = "paid" | "all";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const subject = String(body.subject ?? "").trim();
    const message = String(body.message ?? "").trim();
    const recipientScope: RecipientScope =
      body.recipientScope === "all" ? "all" : "paid";

    if (!subject || !message) {
      return fail("Subject and message are required.");
    }

    const recipientFilter =
      recipientScope === "all"
        ? {
            role: "student",
            email: { $ne: "" },
          }
        : {
            role: "student",
            email: { $ne: "" },
            paymentStatus: true,
            accessStatus: "active",
            accessEndDate: { $gt: new Date() },
          };

    const recipients = await User.find(recipientFilter)
      .select("email firstName")
      .lean<Recipient[]>();

    if (!recipients.length) {
      return fail(
        recipientScope === "all"
          ? "No student users were found."
          : "No active paid student users were found.",
        404
      );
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
          firstName: recipient.firstName,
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
