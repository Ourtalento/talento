import { connectToDatabase } from "../../../../lib/db";
import {
  ensureDefaultLessonMonths,
  getStudentVideoProgress,
  serializeMonth,
} from "../../../../lib/dashboard-content";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import {
  PROGRAM_MAP,
  getProgramPriceForCountry,
  hasSelfPacedLearningAccess,
} from "../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { LessonMonth, LessonProgress } from "../../../../models/Lesson";

export async function GET() {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();

    if (user.role !== "student") return fail("Forbidden", 403);

    const program = PROGRAM_MAP[user.program as keyof typeof PROGRAM_MAP];

    const hasLessonAccess = hasSelfPacedLearningAccess({
      program: user.program,
      country: user.country,
      paymentStatus: user.paymentStatus,
      onboardingStatus: user.onboardingStatus,
    });

    if (!hasLessonAccess) {
      return ok({
        paymentStatus: false,
        months: [],
        continueWatching: [],
        payment: {
          amount:
            getProgramPriceForCountry(program.code, user.country)?.formatted ??
            program.label,
          programName: program.name,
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

    const serializedMonths = months.map(serializeMonth);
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
      paymentStatus: true,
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
