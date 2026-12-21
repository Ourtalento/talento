import { audit } from "../../../../lib/audit";
import { getCoachDirectory, isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { coachRouteError } from "../../../../lib/coach-route";
import { fail, ok } from "../../../../lib/http";
import { hashPassword } from "../../../../lib/password";
import { User } from "../../../../models/User";

/** The lead coach adds coaches to the team. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) return fail("Only the lead coach can add coaches.", 403);

    const body = await request.json().catch(() => ({}));
    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!firstName || !lastName || !email || !password) return fail("Fill in every field.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email.");
    if (password.length < 10) return fail("Use a temporary password of at least 10 characters.");
    if (await User.exists({ email })) return fail("Someone already uses that email.", 409);

    await User.create({
      role: "coach",
      firstName,
      lastName,
      email,
      passwordHash: await hashPassword(password),
      emailVerified: true,
      coachActive: true,
      isLeadCoach: false,
      onboardingStatus: "not_required",
    });

    await audit({ actor: coach, action: "team.add_coach", category: "security", severity: "warning", summary: `Added ${email} as a coach`, target: { type: "user", id: email } });
    return ok({ coaches: await getCoachDirectory() }, 201);
  } catch (error) {
    return coachRouteError(error);
  }
}
