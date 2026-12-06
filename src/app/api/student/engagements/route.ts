import { toClientEngagement } from "../../../../lib/consulting";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { Engagement } from "../../../../models/Engagement";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const engagements = await Engagement.find({
      userId: user._id,
      status: { $ne: "awaiting_payment" },
    }).sort({ createdAt: -1 });

    return ok({ engagements: engagements.map((engagement) => toClientEngagement(engagement, user)) });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    return handleRouteError(error);
  }
}
