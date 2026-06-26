import { connectToDatabase } from "../../../../lib/db";
import {
  COMMAND_THE_ROOM_EVENT,
  sanitizeEventRegistration,
} from "../../../../lib/event-registration";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { sendGrowthEmail } from "../../../../lib/mailer";
import { requireAdminUser } from "../../../../lib/server-auth";
import { EventRegistration } from "../../../../models/EventRegistration";

type RecipientScope = "paid" | "unpaid";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const registrations = await EventRegistration.find({
      eventSlug: COMMAND_THE_ROOM_EVENT.slug,
    })
      .sort({ createdAt: -1 })
      .lean();

    return ok({
      registrations: registrations.map(sanitizeEventRegistration),
      event: COMMAND_THE_ROOM_EVENT,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const body = await request.json();
    const subject = String(body.subject ?? "").trim();
    const message = String(body.message ?? "").trim();
    const recipientScope: RecipientScope =
      body.recipientScope === "unpaid" ? "unpaid" : "paid";

    if (!subject || !message) {
      return fail("Subject and message are required.");
    }

    const paymentStatus =
      recipientScope === "paid" ? "paid" : { $in: ["pending", "failed"] };

    const recipients = await EventRegistration.find({
      eventSlug: COMMAND_THE_ROOM_EVENT.slug,
      paymentStatus,
      email: { $ne: "" },
    })
      .select("email firstName")
      .lean<{ email: string; firstName: string }[]>();

    const uniqueRecipients = Array.from(
      new Map(
        recipients.map((recipient) => [
          recipient.email.toLowerCase(),
          recipient,
        ])
      ).values()
    );

    if (!uniqueRecipients.length) {
      return fail(
        recipientScope === "paid"
          ? "No paid event registrants were found."
          : "No unpaid event registrants were found.",
        404
      );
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
        console.error(
          `Failed to send event email to ${recipient.email}`,
          mailError
        );
        failures.push(recipient.email);
      }
    }

    await EventRegistration.updateMany(
      {
        eventSlug: COMMAND_THE_ROOM_EVENT.slug,
        email: { $in: uniqueRecipients.map((recipient) => recipient.email) },
      },
      { lastEmailSentAt: new Date() }
    );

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
