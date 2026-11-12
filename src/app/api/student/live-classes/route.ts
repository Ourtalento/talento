import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { hasLiveClassAccess } from "../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { LiveClass } from "../../../../models/DashboardContent";

export async function GET() {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const classes = await LiveClass.find({ isPublished: true }).sort({
      startsAt: 1,
    });

    return ok({
      classes: classes.map((liveClass) => {
        const hasAccess =
          hasLiveClassAccess({
            program: user.program,
            country: user.country,
            paymentStatus: user.paymentStatus,
            onboardingStatus: user.onboardingStatus,
            accessStatus: user.accessStatus,
            accessEndDate: user.accessEndDate,
            subscriptionExpiresAt: user.subscriptionExpiresAt,
          }) &&
          (liveClass.accessPrograms.includes(user.program) ||
            liveClass.accessPrograms.includes(user.selectedPlanType) ||
            (user.selectedPlanType === "yearly" && liveClass.accessPrograms.includes("monthly")));
        return {
          id: liveClass._id.toString(),
          title: liveClass.title,
          description: liveClass.description,
          startsAt: liveClass.startsAt,
          meetingUrl: hasAccess ? liveClass.meetingUrl : "",
          bookingUrl: hasAccess ? liveClass.bookingUrl : "",
          accessPrograms: liveClass.accessPrograms,
          hasAccess,
        };
      }),
      userProgram: user.program,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
