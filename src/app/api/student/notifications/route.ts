import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { NotificationItem } from "../../../../models/DashboardContent";

export async function GET() {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const notifications = await NotificationItem.find({
      isPublished: true,
      audiencePrograms: { $in: [user.program, user.selectedPlanType, user.selectedPlanType === "yearly" ? "monthly" : null].filter(Boolean) },
    })
      .sort({ createdAt: -1 })
      .limit(50);

    return ok({
      notifications: notifications.map((notification) => ({
        id: notification._id.toString(),
        title: notification.title,
        message: notification.message,
        type: notification.type,
        createdAt: notification.createdAt,
      })),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
