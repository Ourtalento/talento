import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendGrowthEmail } from "../../../../lib/mailer";
import { requireAdminUser } from "../../../../lib/server-auth";
import { User } from "../../../../models/User";

type Recipient = {
  email: string;
  firstName: string;
};

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const subject = String(body.subject ?? "").trim();
    const message = String(body.message ?? "").trim();

    if (!subject || !message) {
      return fail("Subject and message are required.");
    }

    const recipients = await User.find({
      role: "student",
      email: { $ne: "" },
      paymentStatus: true,
      accessStatus: "active",
      accessEndDate: { $gt: new Date() },
    })
      .select("email firstName")
      .lean<Recipient[]>();

    if (!recipients.length) {
      return fail("No student users were found.", 404);
    }

    const failures: string[] = [];

    for (const recipient of recipients) {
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
      attempted: recipients.length,
      sent: recipients.length - failures.length,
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
