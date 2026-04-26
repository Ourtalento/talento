import { connectToDatabase } from "../../../../lib/db";
import { ensureDefaultLessonMonths, serializeMonth } from "../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { LessonMonth } from "../../../../models/Lesson";

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();
    await ensureDefaultLessonMonths();

    const months = await LessonMonth.find().sort({ monthNumber: 1 });
    return ok({ months: months.map(serializeMonth) });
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
    const action = String(body.action ?? "");

    if (action === "create_month") {
      const title = String(body.title ?? "").trim();
      const description = String(body.description ?? "").trim();
      const monthNumber = Number(body.monthNumber ?? 0);
      if (!title || !monthNumber) return fail("Month title and number are required.");

      const month = await LessonMonth.create({
        title,
        description,
        monthNumber,
        weeks: [],
        isPublished: true,
      });
      return ok({ month: serializeMonth(month) }, 201);
    }

    if (action === "create_week") {
      const monthId = String(body.monthId ?? "");
      const title = String(body.title ?? "").trim();
      const description = String(body.description ?? "").trim();
      const weekNumber = Number(body.weekNumber ?? 0);
      if (!monthId || !title || !weekNumber) {
        return fail("Month, week title, and week number are required.");
      }

      const month = await LessonMonth.findById(monthId);
      if (!month) return fail("Month not found.", 404);
      month.weeks.push({ title, description, weekNumber, videos: [], tasks: [] });
      await month.save();
      return ok({ month: serializeMonth(month) }, 201);
    }

    if (action === "create_video") {
      const monthId = String(body.monthId ?? "");
      const weekId = String(body.weekId ?? "");
      const title = String(body.title ?? "").trim();
      const description = String(body.description ?? "").trim();
      const bunnyCdnUrl = String(body.bunnyCdnUrl ?? "").trim();
      if (!monthId || !weekId || !title || !bunnyCdnUrl) {
        return fail("Week, video title, and Bunny CDN URL are required.");
      }

      const month = await LessonMonth.findById(monthId);
      const week = month?.weeks.id(weekId);
      if (!month || !week) return fail("Week not found.", 404);

      week.videos.push({
        title,
        description,
        bunnyCdnUrl,
        thumbnailUrl: String(body.thumbnailUrl ?? "").trim(),
        durationLabel: String(body.durationLabel ?? "").trim(),
        order: Number(body.order ?? week.videos.length + 1),
        isPublished: true,
      });
      await month.save();
      return ok({ month: serializeMonth(month) }, 201);
    }

    if (action === "create_task") {
      const monthId = String(body.monthId ?? "");
      const weekId = String(body.weekId ?? "");
      const title = String(body.title ?? "").trim();
      const description = String(body.description ?? "").trim();
      if (!monthId || !weekId || !title) {
        return fail("Week and task title are required.");
      }

      const month = await LessonMonth.findById(monthId);
      const week = month?.weeks.id(weekId);
      if (!month || !week) return fail("Week not found.", 404);

      week.tasks.push({
        title,
        description,
        resourceUrl: String(body.resourceUrl ?? "").trim(),
        order: Number(body.order ?? week.tasks.length + 1),
      });
      await month.save();
      return ok({ month: serializeMonth(month) }, 201);
    }

    return fail("Unsupported course action.");
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const body = await request.json();
    const month = await LessonMonth.findById(String(body.monthId ?? ""));
    if (!month) return fail("Month not found.", 404);

    if (body.weekId) {
      const week = month.weeks.id(String(body.weekId));
      if (!week) return fail("Week not found.", 404);
      if ("title" in body) week.title = String(body.title ?? "").trim();
      if ("description" in body) week.description = String(body.description ?? "").trim();
      if ("weekNumber" in body) week.weekNumber = Number(body.weekNumber);
      if ("isPublished" in body) week.isPublished = Boolean(body.isPublished);
    } else {
      if ("title" in body) month.title = String(body.title ?? "").trim();
      if ("description" in body) month.description = String(body.description ?? "").trim();
      if ("monthNumber" in body) month.monthNumber = Number(body.monthNumber);
      if ("isPublished" in body) month.isPublished = Boolean(body.isPublished);
    }

    await month.save();
    return ok({ month: serializeMonth(month) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const body = await request.json();
    const action = String(body.action ?? "");
    const month = await LessonMonth.findById(String(body.monthId ?? ""));
    if (!month) return fail("Month not found.", 404);

    if (action === "delete_month") {
      await month.deleteOne();
      return ok({ deleted: true });
    }

    if (action === "delete_week") {
      month.weeks.pull(String(body.weekId ?? ""));
      await month.save();
      return ok({ month: serializeMonth(month) });
    }

    const week = month.weeks.id(String(body.weekId ?? ""));
    if (!week) return fail("Week not found.", 404);

    if (action === "delete_video") {
      week.videos.pull(String(body.videoId ?? ""));
    } else if (action === "delete_task") {
      week.tasks.pull(String(body.taskId ?? ""));
    } else {
      return fail("Unsupported delete action.");
    }

    await month.save();
    return ok({ month: serializeMonth(month) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
