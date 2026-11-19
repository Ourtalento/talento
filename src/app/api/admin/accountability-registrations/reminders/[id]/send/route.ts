import { isValidObjectId } from "mongoose";
import { sendReminderBatch } from "../../../../../../../lib/accountability-reminders";
import { connectToDatabase } from "../../../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../../../lib/http";
import { requireAdminUser } from "../../../../../../../lib/server-auth";
import { AccountabilityReminderDelivery } from "../../../../../../../models/AccountabilityReminder";

export const maxDuration = 300;

// Sends the next batch of a saved reminder. Call until `remaining` is 0.
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminUser();
    await connectToDatabase();
    await AccountabilityReminderDelivery.init();

    const { id } = await context.params;
    if (!isValidObjectId(id)) return fail("Reminder not found.", 404);

    const result = await sendReminderBatch(id);
    if (!result) return fail("Reminder not found.", 404);
    return ok(result);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    if (error instanceof Error && error.message === "Forbidden") return fail("Forbidden", 403);
    return handleRouteError(error);
  }
}
