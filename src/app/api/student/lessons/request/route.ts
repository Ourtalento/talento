import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { sendSupportRequestEmail } from "../../../../../lib/mailer";
import { requireAuthenticatedUser } from "../../../../../lib/server-auth";
import { LessonRequest } from "../../../../../models/Lesson";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const details = String(body.details ?? "").trim();

    if (!title || !details) {
      return fail("Lesson title and request details are required.");
    }

    const lessonRequest = await LessonRequest.create({
      userId: user._id,
      title,
      details,
    });

    try {
      await sendSupportRequestEmail({
        fullName: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
        message: `Lesson topic: ${title}\n\n${details}`,
      });
    } catch (mailError) {
      console.error("Failed to send lesson request email", mailError);
    }

    return ok({ requestId: lessonRequest._id.toString() }, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
