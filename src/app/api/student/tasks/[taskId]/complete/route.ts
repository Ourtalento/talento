import { connectToDatabase } from "../../../../../../lib/db";
import { ensureDefaultLessonMonths, findTaskById } from "../../../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import {
  canAccessLessonScope,
  hasSelfPacedLearningAccess,
} from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { LessonMonth, TaskProgress } from "../../../../../../models/Lesson";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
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

    const { taskId } = await context.params;
    const body = await request.json();
    const completed = Boolean(body.completed);

    await ensureDefaultLessonMonths();
    const months = await LessonMonth.find({ isPublished: true });
    const match = findTaskById(months, taskId);
    if (!match) return fail("Task not found.", 404);
    if (!canAccessLessonScope(user, match.month.monthNumber, match.week.weekNumber)) {
      return fail("Payment required.", 402);
    }

    await TaskProgress.findOneAndUpdate(
      { userId: user._id, taskId },
      {
        userId: user._id,
        taskId,
        weekId: match.week._id.toString(),
        monthId: match.month._id.toString(),
        completed,
        completedAt: completed ? new Date() : null,
      },
      { upsert: true, new: true }
    );

    return ok({ completed });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
