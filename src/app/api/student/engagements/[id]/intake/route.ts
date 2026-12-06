import { Types } from "mongoose";
import { fail, handleRouteError, ok } from "../../../../../../lib/http";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { Engagement } from "../../../../../../models/Engagement";

const FIELDS = ["whatYouDo", "audience", "goal", "obstacle", "links"] as const;
const REQUIRED = ["whatYouDo", "audience", "goal"] as const;

/** The short intake a client fills in before their first session. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Programme not found.", 404);

    const body = await request.json().catch(() => ({}));
    const intake: Record<string, string | Date> = {};
    for (const field of FIELDS) {
      intake[field] = String(body[field] ?? "").trim().slice(0, 2000);
    }
    if (REQUIRED.some((field) => !intake[field])) {
      return fail("Answer the first three questions so your coach can prepare.");
    }
    intake.submittedAt = new Date();

    const engagement = await Engagement.findOneAndUpdate(
      { _id: id, userId: user._id, status: { $nin: ["awaiting_payment", "cancelled"] } },
      { $set: { intake } },
      { new: true }
    );
    if (!engagement) return fail("Programme not found.", 404);

    return ok({ submitted: true });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    return handleRouteError(error);
  }
}
