import { Types } from "mongoose";
import { getCheckInWeek, toClientCheckIn } from "../../../../../../lib/coaching";
import { fail, handleRouteError, ok } from "../../../../../../lib/http";
import { requireAuthenticatedUser } from "../../../../../../lib/server-auth";
import { CheckIn } from "../../../../../../models/CheckIn";
import { Engagement } from "../../../../../../models/Engagement";

/** Submit this week's accountability check-in for a Brand Build. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Programme not found.", 404);

    const engagement = await Engagement.findOne({
      _id: id,
      userId: user._id,
      offer: "brand_build",
      status: { $in: ["booked", "in_progress"] },
    });
    if (!engagement) return fail("Check-ins open once your Brand Build is under way.", 404);

    const body = await request.json().catch(() => ({}));
    const wins = String(body.wins ?? "").trim().slice(0, 3000);
    const nextSteps = String(body.nextSteps ?? "").trim().slice(0, 3000);
    const blockers = String(body.blockers ?? "").trim().slice(0, 3000);
    const confidence = Math.min(5, Math.max(1, Math.round(Number(body.confidence) || 3)));
    if (!wins || !nextSteps) return fail("Share at least one win and your next steps.");

    const week = getCheckInWeek(engagement);
    const existing = await CheckIn.findOne({ engagementId: engagement._id, week });
    if (existing?.coachReply) {
      return fail("Your coach has already replied to this week's check-in.", 409);
    }

    const checkIn = await CheckIn.findOneAndUpdate(
      { engagementId: engagement._id, week },
      { $set: { userId: user._id, wins, blockers, nextSteps, confidence } },
      { new: true, upsert: true }
    );

    return ok({ checkIn: toClientCheckIn(checkIn) }, existing ? 200 : 201);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return fail("Unauthorized", 401);
    return handleRouteError(error);
  }
}
