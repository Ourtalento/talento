import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { sendOnboardingDecisionEmail } from "../../../../../lib/mailer";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { OnboardingApplication } from "../../../../../models/OnboardingApplication";
import { User } from "../../../../../models/User";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    const admin = await requireAdminUser();
    const { id } = await context.params;
    const body = await request.json();
    const decision = String(body.status ?? "").trim();

    if (!["approved", "rejected"].includes(decision)) {
      return fail("Status must be approved or rejected.");
    }

    const application = await OnboardingApplication.findById(id);
    if (!application) return fail("Application not found.", 404);

    const user = await User.findById(application.userId);
    if (!user) return fail("Student not found.", 404);

    application.status = decision;
    application.reviewedAt = new Date();
    application.reviewedBy = admin._id;
    await application.save();

    user.onboardingStatus = decision;
    await user.save();

    try {
      const origin = new URL(request.url).origin;
      await sendOnboardingDecisionEmail({
        email: user.email,
        firstName: user.firstName,
        accepted: decision === "approved",
        dashboardUrl: `${origin}/dashboard`,
      });
    } catch (mailError) {
      console.error("Failed to send onboarding decision email", mailError);
    }

    return ok({ status: decision });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
