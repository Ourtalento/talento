import { isLeadOrAdmin, requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";
import { lagosMonth } from "../../../../../../lib/lagos-time";
import { requireMember, teamRouteError, TeamActionError } from "../../../../../../lib/showing-up-admin";
import { CallCreditGrant } from "../../../../../../models/CallCreditGrant";

/** Lead coach or admin: give (or take back) mentor-call credits for this month, with a reason. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) throw new TeamActionError("Only the lead coach or an admin can change credits.", 403);
    const { id } = await params;
    await requireMember(coach, id);
    const body = await request.json().catch(() => ({}));
    const amount = Number(body.amount);
    const reason = String(body.reason ?? "").trim().slice(0, 300);
    if (!Number.isInteger(amount) || amount === 0 || amount < -10 || amount > 20) throw new TeamActionError("Credits must be a whole number from -10 to 20.");
    if (!reason) throw new TeamActionError("Give a reason, for the record.");
    await CallCreditGrant.create({ userId: id, month: lagosMonth(), amount, reason, grantedBy: coach._id });
    return ok({ granted: amount }, 201);
  } catch (error) {
    return teamRouteError(error);
  }
}
