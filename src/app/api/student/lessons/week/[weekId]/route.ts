import { connectToDatabase } from "../../../../../../lib/db";
import {
  ensureDefaultLessonMonths,
  getStudentTaskProgress,
  getStudentVideoProgress,
  serializeMonth,
} from "../../../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import {
  canAccessLessonScope,
  hasSelfPacedLearningAccess,
} from "../../../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { LessonMonth } from "../../../../../../models/Lesson";

export async function GET(
  _request: Request,
  context: { params: Promise<{ weekId: string }> }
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

    const { weekId } = await context.params;
    await ensureDefaultLessonMonths();
    const months = await LessonMonth.find({ isPublished: true }).sort({
      monthNumber: 1,
    });
    const serializedMonths = months.map(serializeMonth);
    const month = serializedMonths.find((item) =>
      item.weeks.some((week) => week.id === weekId)
    );
    const week = month?.weeks.find((item) => item.id === weekId);

    if (!month || !week) return fail("Week not found.", 404);
    if (!canAccessLessonScope(user, month.monthNumber, week.weekNumber)) {
      return fail("Payment required.", 402);
    }

    const [videoProgress, taskProgress] = await Promise.all([
      getStudentVideoProgress(user._id.toString()),
      getStudentTaskProgress(user._id.toString()),
    ]);

    return ok({
      month: { id: month.id, title: month.title, monthNumber: month.monthNumber },
      week: {
        ...week,
        videos: week.videos.map((video) => ({
          ...video,
          isStarred: videoProgress.get(video.id)?.isStarred ?? false,
        })),
        tasks: week.tasks.map((task) => ({
          ...task,
          completed: taskProgress.get(task.id) ?? false,
        })),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
