import { Types } from "mongoose";
import { canCoachEngagement, requireCoach } from "../../../../../../lib/coaching";
import { coachRouteError } from "../../../../../../lib/coach-route";
import { notifyCheckInReply } from "../../../../../../lib/consulting-emails";
import { fail, ok } from "../../../../../../lib/http";
import { CheckIn } from "../../../../../../models/CheckIn";
import { Engagement } from "../../../../../../models/Engagement";

/** Reply to a client's weekly check-in. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Check-in not found.", 404);

    const checkIn = await CheckIn.findById(id);
    const engagement = checkIn ? await Engagement.findById(checkIn.engagementId) : null;
    if (!checkIn || !engagement || !canCoachEngagement(coach, engagement)) return fail("Check-in not found.", 404);

    const body = await request.json().catch(() => ({}));
    const reply = String(body.reply ?? "").trim().slice(0, 5000);
    if (!reply) return fail("Write a reply first.");

    const firstReply = !checkIn.coachReply;
    checkIn.coachReply = reply;
    checkIn.repliedAt = new Date();
    checkIn.repliedBy = coach._id;
    await checkIn.save();

    if (firstReply) await notifyCheckInReply(checkIn.userId, checkIn.week);
    return ok({ replied: true });
  } catch (error) {
    return coachRouteError(error);
  }
}
