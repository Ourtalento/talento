import { connectToDatabase } from "../../../../../../lib/db";
import { ensureDefaultLessonMonths, findVideoById } from "../../../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import {
  canAccessLessonScope,
  hasSelfPacedLearningAccess,
} from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { LessonMonth, LessonProgress } from "../../../../../../models/Lesson";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ videoId: string }> }
) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);
    if (
      !hasSelfPacedLearningAccess({
        program: user.program,
        country: user.country,
        paymentStatus: user.paymentStatus,
        onboardingStatus: user.onboardingStatus,
        accessStatus: user.accessStatus,
        selectedPlanType: user.selectedPlanType,
        accessEndDate: user.accessEndDate,
        subscriptionExpiresAt: user.subscriptionExpiresAt,
      })
    ) {
      return fail("Payment required.", 402);
    }

    const { videoId } = await context.params;
    const body = await request.json();
    const progressSeconds = Number(body.progressSeconds ?? 0);

    await ensureDefaultLessonMonths();
    const months = await LessonMonth.find({ isPublished: true });
    const match = findVideoById(months, videoId);
    if (!match) return fail("Video not found.", 404);
    if (!canAccessLessonScope(user, match.month.monthNumber, match.week.weekNumber)) {
      return fail("Payment required.", 402);
    }

    await LessonProgress.findOneAndUpdate(
      { userId: user._id, videoId },
      {
        $set: {
          userId: user._id,
          videoId,
          weekId: match.week._id.toString(),
          monthId: match.month._id.toString(),
          lastWatchedAt: new Date(),
          progressSeconds: Number.isFinite(progressSeconds) ? progressSeconds : 0,
        },
      },
      { upsert: true, new: true }
    );

    return ok({ saved: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
