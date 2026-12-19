import { Types } from "mongoose";
import { sendPushToUser } from "../../../../../lib/app-push";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";
import { canManageMember, teamRouteError, TeamActionError } from "../../../../../lib/showing-up-admin";
import { WeeklyCheckIn } from "../../../../../models/WeeklyCheckIn";

/** Reply to a member's Sunday check-in from the app. They get a push the first time. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const checkIn = Types.ObjectId.isValid(id) ? await WeeklyCheckIn.findById(id) : null;
    if (!checkIn || !(await canManageMember(coach, String(checkIn.userId)))) throw new TeamActionError("Check-in not found.", 404);
    const body = await request.json().catch(() => ({}));
    const reply = String(body.reply ?? "").trim().slice(0, 2000);
    if (!reply) throw new TeamActionError("Write a reply first.");
    const first = !checkIn.coachReply;
    checkIn.coachReply = reply;
    checkIn.repliedBy = coach._id;
    checkIn.repliedAt = new Date();
    await checkIn.save();
    if (first) {
      await sendPushToUser(String(checkIn.userId), {
        title: `${coach.firstName} replied to your check-in`,
        body: reply.slice(0, 140),
        data: { url: "/check-in" },
      });
    }
    return ok({ replied: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
