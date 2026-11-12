import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { NotificationItem } from "../../../../models/DashboardContent";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const notifications = await NotificationItem.find().sort({ createdAt: -1 });
    return ok({
      notifications: notifications.map((item) => ({
        id: item._id.toString(),
        title: item.title,
        message: item.message,
        type: item.type,
        audiencePrograms: item.audiencePrograms,
        isPublished: item.isPublished,
        createdAt: item.createdAt,
      })),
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
    const title = String(body.title ?? "").trim();
    const message = String(body.message ?? "").trim();
    if (!title || !message) return fail("Title and message are required.");

    const notification = await NotificationItem.create({
      title,
      message,
      type: String(body.type ?? "announcement"),
      audiencePrograms: Array.isArray(body.audiencePrograms)
        ? body.audiencePrograms
        : ["monthly", "yearly", "three_months"],
      isPublished: true,
    });
    return ok({ id: notification._id.toString() }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }
    return handleRouteError(error);
  }
}
