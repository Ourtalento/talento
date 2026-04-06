import { connectToDatabase } from "../../../../lib/db";
import { cloudinary } from "../../../../lib/cloudinary";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { Lesson } from "../../../../models/Lesson";

function parsePrograms(rawPrograms: FormDataEntryValue[]) {
  return rawPrograms
    .map((entry) => String(entry).trim())
    .filter(Boolean);
}

export async function GET() {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const lessons = await Lesson.find().sort({ createdAt: -1 });
    return ok({
      lessons: lessons.map((lesson) => ({
        id: lesson._id.toString(),
        title: lesson.title,
        description: lesson.description,
        videoUrl: lesson.videoUrl,
        thumbnailUrl: lesson.thumbnailUrl,
        programs: lesson.programs,
        isPublished: lesson.isPublished,
        createdAt: lesson.createdAt,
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
    const admin = await requireAdminUser();
    const formData = await request.formData();

    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const programs = parsePrograms(formData.getAll("programs"));
    const file = formData.get("file");

    if (!title || !programs.length) {
      return fail("Title and at least one program are required.");
    }

    if (!(file instanceof File)) {
      return fail("A video file is required.");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "talento/lessons",
          resource_type: "video",
        },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error("Video upload failed."));
            return;
          }

          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        }
      );

      stream.end(bytes);
    });

    const lesson = await Lesson.create({
      title,
      description,
      programs,
      videoUrl: uploadResult.secure_url,
      cloudinaryPublicId: uploadResult.public_id,
      uploadedBy: admin._id,
      isPublished: true,
    });

    return ok(
      {
        lesson: {
          id: lesson._id.toString(),
          title: lesson.title,
          description: lesson.description,
          videoUrl: lesson.videoUrl,
          programs: lesson.programs,
          isPublished: lesson.isPublished,
        },
      },
      201
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
