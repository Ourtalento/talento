import { buildBunnyObjectPath, uploadFileToBunny } from "../../../../lib/bunny";
import { connectToDatabase } from "../../../../lib/db";
import { ensureDefaultLessonMonths, serializeMonth } from "../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { LessonMonth } from "../../../../models/Lesson";

export const runtime = "nodejs";
export const maxDuration = 300;

async function getPostBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return { kind: "json" as const, body: await request.json() };
  }

  const formData = await request.formData();
  return {
    kind: "form" as const,
    body: Object.fromEntries(formData.entries()),
    formData,
  };
}

function getStringValue(body: Record<string, FormDataEntryValue | unknown>, key: string) {
  return String(body[key] ?? "").trim();
}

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
    const parsedBody = await getPostBody(request);
    const body = parsedBody.body;
    const action = getStringValue(body, "action");

    if (action === "create_month") {
      const title = getStringValue(body, "title");
      const description = getStringValue(body, "description");
      const monthNumber = Number(body.monthNumber ?? 0);
      if (!title || !monthNumber) return fail("Module title and number are required.");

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
      const monthId = getStringValue(body, "monthId");
      const title = getStringValue(body, "title");
      const description = getStringValue(body, "description");
      const weekNumber = Number(body.weekNumber ?? 0);
      if (!monthId || !title || !weekNumber) {
        return fail("Module, week title, and week number are required.");
      }

      const month = await LessonMonth.findById(monthId);
      if (!month) return fail("Module not found.", 404);
      month.weeks.push({ title, description, weekNumber, videos: [], tasks: [] });
      await month.save();
      return ok({ month: serializeMonth(month) }, 201);
    }

    if (action === "create_video") {
      const monthId = getStringValue(body, "monthId");
      const weekId = getStringValue(body, "weekId");
      const title = getStringValue(body, "title");
      const description = getStringValue(body, "description");
      let bunnyCdnUrl = getStringValue(body, "bunnyCdnUrl");
      let thumbnailUrl = getStringValue(body, "thumbnailUrl");
      const videoFile = parsedBody.kind === "form" ? parsedBody.formData.get("videoFile") : null;
      const thumbnailFile =
        parsedBody.kind === "form" ? parsedBody.formData.get("thumbnailFile") : null;

      if (!monthId || !weekId || !title) {
        return fail("Week and video title are required.");
      }

      const month = await LessonMonth.findById(monthId);
      const week = month?.weeks.id(weekId);
      if (!month || !week) return fail("Week not found.", 404);

      if (videoFile instanceof File && videoFile.size > 0) {
        const path = buildBunnyObjectPath({
          folder: `lessons/month-${month.monthNumber}/week-${week.weekNumber}/videos`,
          originalName: videoFile.name,
          fallbackExtension: "mp4",
        });
        bunnyCdnUrl = await uploadFileToBunny({ file: videoFile, path });
      }

      if (thumbnailFile instanceof File && thumbnailFile.size > 0) {
        const path = buildBunnyObjectPath({
          folder: `lessons/month-${month.monthNumber}/week-${week.weekNumber}/thumbnails`,
          originalName: thumbnailFile.name,
          fallbackExtension: "jpg",
        });
        thumbnailUrl = await uploadFileToBunny({ file: thumbnailFile, path });
      }

      if (!bunnyCdnUrl) {
        return fail("Upload a lesson video file.");
      }

      week.videos.push({
        title,
        description,
        bunnyCdnUrl,
        thumbnailUrl,
        durationLabel: getStringValue(body, "durationLabel"),
        order: Number(body.order ?? week.videos.length + 1),
        isPublished: true,
      });
      await month.save();
      return ok({ month: serializeMonth(month) }, 201);
    }

    if (action === "create_task") {
      const monthId = getStringValue(body, "monthId");
      const weekId = getStringValue(body, "weekId");
      const title = getStringValue(body, "title");
      const description = getStringValue(body, "description");
      if (!monthId || !weekId || !title) {
        return fail("Week and task title are required.");
      }

      const month = await LessonMonth.findById(monthId);
      const week = month?.weeks.id(weekId);
      if (!month || !week) return fail("Week not found.", 404);

      week.tasks.push({
        title,
        description,
        resourceUrl: getStringValue(body, "resourceUrl"),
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
    if (!month) return fail("Module not found.", 404);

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
    if (!month) return fail("Module not found.", 404);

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
