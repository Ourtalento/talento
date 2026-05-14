import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { hasSelfPacedLearningAccess } from "../../../../lib/programs";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { ResourceItem } from "../../../../models/DashboardContent";

export async function GET() {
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

    const resources = await ResourceItem.find({ isPublished: true }).sort({
      createdAt: -1,
    });

    return ok({
      resources: resources.map((resource) => ({
        id: resource._id.toString(),
        title: resource.title,
        description: resource.description,
        type: resource.type,
        url: resource.url,
        createdAt: resource.createdAt,
      })),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
