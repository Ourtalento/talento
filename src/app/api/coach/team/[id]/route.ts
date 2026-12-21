import { audit } from "../../../../../lib/audit";
import { Types } from "mongoose";
import { getCoachDirectory, isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { coachRouteError } from "../../../../../lib/coach-route";
import { fail, ok } from "../../../../../lib/http";
import { User } from "../../../../../models/User";

/** Activate or deactivate a coach. The lead coach can't be deactivated here. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) return fail("Only the lead coach can manage the team.", 403);

    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) return fail("Coach not found.", 404);
    const member = await User.findOne({ _id: id, role: "coach" });
    if (!member) return fail("Coach not found.", 404);
    if (member.isLeadCoach) return fail("The lead coach can't be deactivated.", 409);

    const body = await request.json().catch(() => ({}));
    if (typeof body.active !== "boolean") return fail("Say whether the coach is active.");
    member.coachActive = body.active;
    await member.save();
    await audit({
      actor: coach,
      action: "team.update_coach",
      category: "security",
      summary: `Updated the coach ${member.email}: ${Object.keys(body).join(", ") || "no change"}`,
      target: { type: "user", id: member._id },
    });

    return ok({ coaches: await getCoachDirectory() });
  } catch (error) {
    return coachRouteError(error);
  }
}
