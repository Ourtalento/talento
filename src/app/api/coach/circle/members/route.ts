import { giftCircleMonths } from "../../../../../lib/circle";
import { isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { coachRouteError } from "../../../../../lib/coach-route";
import { fail, ok } from "../../../../../lib/http";
import { User } from "../../../../../models/User";

/** Gift Growth Circle months to a member by email (lead coach and admins). */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) return fail("Only the lead coach can gift memberships.", 403);

    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const months = Math.round(Number(body.months ?? 1));
    if (!email) return fail("Enter the member's email.");
    if (!Number.isInteger(months) || months < 1 || months > 12) return fail("Gift between 1 and 12 months.");

    const member = await User.findOne({ email, role: "student" });
    if (!member) return fail("No client account uses that email. Ask them to sign up first.", 404);

    const { membership } = await giftCircleMonths(member._id, months);
    return ok({ email, accessEndsAt: membership?.accessEndsAt ?? null }, 201);
  } catch (error) {
    return coachRouteError(error);
  }
}
