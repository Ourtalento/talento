import { connectToDatabase } from "../../../../../lib/db";
import { cloudinary } from "../../../../../lib/cloudinary";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { Lesson } from "../../../../../models/Lesson";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;
    const body = await request.json();

    const lesson = await Lesson.findById(id);
    if (!lesson) {
      return fail("Lesson not found.", 404);
    }

    if ("title" in body) lesson.title = String(body.title ?? "").trim();
    if ("description" in body) {
      lesson.description = String(body.description ?? "").trim();
    }
    if (Array.isArray(body.programs)) {
      lesson.programs = body.programs.map((program: string) => String(program));
    }
    if ("isPublished" in body) {
      lesson.isPublished = Boolean(body.isPublished);
    }

    await lesson.save();

    return ok({
      lesson: {
        id: lesson._id.toString(),
        title: lesson.title,
        description: lesson.description,
        videoUrl: lesson.videoUrl,
        programs: lesson.programs,
        isPublished: lesson.isPublished,
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const lesson = await Lesson.findById(id);
    if (!lesson) {
      return fail("Lesson not found.", 404);
    }

    if (lesson.cloudinaryPublicId) {
      await cloudinary.uploader.destroy(lesson.cloudinaryPublicId, {
        resource_type: "video",
      });
    }

    await lesson.deleteOne();
    return ok({ deleted: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
