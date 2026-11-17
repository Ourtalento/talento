import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { runSubscriptionMaintenance } from "../../../../lib/subscriptions";

// Manual trigger for the same job the daily cron runs. Safe to call more than
// once a day: each reminder is only sent once per billing period.
export async function POST() {
  try {
    await connectToDatabase();
    await requireAdminUser();
    return ok(await runSubscriptionMaintenance());
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
