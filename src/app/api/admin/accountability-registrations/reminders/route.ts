import {
  firstNameOf,
  parseReminderInput,
  reminderProgress,
} from "../../../../../lib/accountability-reminders";
import { connectToDatabase } from "../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { sendAccountabilityReminderEmail } from "../../../../../lib/mailer";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { AccountabilityRegistration } from "../../../../../models/AccountabilityRegistration";
import { AccountabilityReminder } from "../../../../../models/AccountabilityReminder";

function authError(error: unknown) {
  if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
  if (error instanceof Error && error.message === "Forbidden") return fail("Forbidden", 403);
  return handleRouteError(error);
}

// Recent reminders with how many registrants each reached.
export async function GET() {
  try {
    await requireAdminUser();
    await connectToDatabase();
    const [reminders, recipients] = await Promise.all([
      AccountabilityReminder.find({}).sort({ createdAt: -1 }).limit(10).lean(),
      AccountabilityRegistration.countDocuments({}),
    ]);
    const withProgress = await Promise.all(
      reminders.map(async (reminder) => ({
        id: String(reminder._id),
        subject: reminder.subject,
        message: reminder.message,
        ctaLabel: reminder.ctaLabel,
        ctaUrl: reminder.ctaUrl,
        createdAt: reminder.createdAt,
        ...(await reminderProgress(reminder._id)),
      }))
    );
    return ok({ reminders: withProgress, recipients });
  } catch (error) {
    return authError(error);
  }
}

// `{ test: true }` emails only the signed-in admin. Otherwise the reminder is
// saved and its id returned; the panel then calls /reminders/[id]/send.
export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    await connectToDatabase();

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return fail("Please fill in the reminder form.");
    }

    const parsed = parseReminderInput(body);
    if (!parsed.ok) return fail(parsed.message);

    if (body.test === true) {
      try {
        await sendAccountabilityReminderEmail({
          email: admin.email,
          firstName: firstNameOf(admin.firstName ?? ""),
          ...parsed.value,
        });
      } catch (error) {
        console.error("Test reminder failed", error);
        return fail("The test email could not be sent. Check the mail server settings.", 502);
      }
      return ok({ test: true, sentTo: admin.email });
    }

    const reminder = await AccountabilityReminder.create({
      ...parsed.value,
      createdBy: admin.email,
    });
    return ok({ reminderId: String(reminder._id) }, 201);
  } catch (error) {
    return authError(error);
  }
}
