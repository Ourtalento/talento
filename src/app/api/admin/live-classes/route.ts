import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { LiveClass } from "../../../../models/DashboardContent";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const classes = await LiveClass.find().sort({ startsAt: 1 });
    return ok({
      classes: classes.map((item) => ({
        id: item._id.toString(),
        title: item.title,
        description: item.description,
        startsAt: item.startsAt,
        meetingUrl: item.meetingUrl,
        bookingUrl: item.bookingUrl,
        accessPrograms: item.accessPrograms,
        isPublished: item.isPublished,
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
    const liveClass = await LiveClass.create({
      title: String(body.title ?? "").trim(),
      description: String(body.description ?? "").trim(),
      startsAt: new Date(String(body.startsAt ?? "")),
      meetingUrl: String(body.meetingUrl ?? "").trim(),
      bookingUrl: String(body.bookingUrl ?? "").trim(),
      accessPrograms: Array.isArray(body.accessPrograms)
        ? body.accessPrograms
        : ["monthly", "yearly", "three_months"],
      isPublished: true,
    });
    return ok({ id: liveClass._id.toString() }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }
    return handleRouteError(error);
  }
}
