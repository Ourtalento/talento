import { SUSPENDED_MESSAGE } from "../../../../../lib/account-security";
import { recordSignIn } from "../../../../../lib/audit";
import { connectToDatabase } from "../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { comparePassword } from "../../../../../lib/password";
import { setSessionCookie } from "../../../../../lib/session";
import { canUsePortal, portalHome } from "../../../../../lib/staff";
import { toSessionUser } from "../../../../../lib/users";
import { User } from "../../../../../models/User";

/** Sign in to the team portal: admins, coaches, mentors and community managers. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email || !password) return fail("Email and password are required.");

    await connectToDatabase();
    const user = await User.findOne({ email });
    const allowed = user && canUsePortal(user);
    if (!allowed || !(await comparePassword(password, user.passwordHash))) {
      await recordSignIn({ surface: "coach", email, user: allowed ? user : null, ok: false, reason: allowed ? "wrong password" : "not on the team", request });
      return fail("Invalid email or password.", 401);
    }
    if (user.suspendedAt || user.deletedAt) {
      await recordSignIn({ surface: "coach", email, user, ok: false, reason: "suspended", request });
      return fail(SUSPENDED_MESSAGE, 403);
    }
    await recordSignIn({ surface: "coach", email, user, ok: true, request });

    await setSessionCookie(toSessionUser({ ...user.toObject(), emailVerified: true }));
    return ok({ redirectTo: portalHome(user.role) });
  } catch (error) {
    return handleRouteError(error);
  }
}
