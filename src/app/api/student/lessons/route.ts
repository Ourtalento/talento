import { connectToDatabase } from "../../../../lib/db";
import {
  ensureDefaultLessonMonths,
  getStudentVideoProgress,
  serializeMonth,
} from "../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import {
  canAccessLessonScope,
  getAccessStatus,
  getEffectivePricingCountry,
  getProgramByCode,
  getProgramPriceForCountry,
  hasSelfPacedLearningAccess,
  hasFullProgramAccess,
} from "../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { LessonMonth, LessonProgress } from "../../../../models/Lesson";

export async function GET() {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();

    if (user.role !== "student") return fail("Forbidden", 403);

    const program = getProgramByCode(user.selectedPlanType ?? user.program);
    const accessStatus = getAccessStatus(user);

    const hasLessonAccess = hasSelfPacedLearningAccess({
      program: user.program,
      country: user.country,
      paymentStatus: user.paymentStatus,
      onboardingStatus: user.onboardingStatus,
      accessStatus: user.accessStatus,
      selectedPlanType: user.selectedPlanType,
      accessEndDate: user.accessEndDate,
      subscriptionExpiresAt: user.subscriptionExpiresAt,
    });

    if (!hasLessonAccess) {
      return ok({
        paymentStatus: false,
        hasLessonAccess: false,
        months: [],
        continueWatching: [],
        accessStatus,
        payment: {
          amount:
            getProgramPriceForCountry(
              user.selectedPlanType ?? user.program,
              getEffectivePricingCountry(user),
              user.subscriptionStage
            )?.formatted ?? program?.label ?? "selected plan",
          programName: program?.name ?? "selected plan",
        },
      });
    }

    await ensureDefaultLessonMonths();
    const months = await LessonMonth.find({ isPublished: true }).sort({
      monthNumber: 1,
    });
    const progress = await getStudentVideoProgress(user._id.toString());
    const recentProgress = await LessonProgress.find({
      userId: user._id,
      lastWatchedAt: { $ne: null },
    })
      .sort({ lastWatchedAt: -1 })
      .limit(6);

    const serializedMonths = months.map(serializeMonth).flatMap((month) => {
      if (hasFullProgramAccess(user)) return [month];
      if (!canAccessLessonScope(user, month.monthNumber)) return [];
      return [
        {
          ...month,
          weeks: month.weeks.filter((week) =>
            canAccessLessonScope(user, month.monthNumber, week.weekNumber)
          ),
        },
      ];
    });
    const videos = serializedMonths.flatMap((month) =>
      month.weeks.flatMap((week) =>
        week.videos.map((video) => ({
          ...video,
          monthId: month.id,
          monthTitle: month.title,
          weekId: week.id,
          weekTitle: week.title,
          isStarred: progress.get(video.id)?.isStarred ?? false,
        }))
      )
    );
    const videoMap = new Map(videos.map((video) => [video.id, video]));

    return ok({
      paymentStatus: Boolean(user.paymentStatus),
      hasLessonAccess,
      accessStatus,
      months: serializedMonths.map((month) => ({
        ...month,
        weeks: month.weeks.map((week) => ({
          ...week,
          videos: week.videos.map((video) => ({
            ...video,
            isStarred: progress.get(video.id)?.isStarred ?? false,
          })),
        })),
      })),
      continueWatching: recentProgress
        .map((item) => videoMap.get(item.videoId))
        .filter(Boolean),
      payment: null,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
