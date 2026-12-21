import { SUSPENDED_MESSAGE } from "../../../../../lib/account-security";
import { recordSignIn } from "../../../../../lib/audit";
import { connectToDatabase } from "../../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { comparePassword } from "../../../../../lib/password";
import { setSessionCookie } from "../../../../../lib/session";
import { toSessionUser } from "../../../../../lib/users";
import { User } from "../../../../../models/User";

/** Sign in to the coach portal. Admins can use it too. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (!email || !password) return fail("Email and password are required.");

    await connectToDatabase();
    const user = await User.findOne({ email });
    const allowed = user && (user.role === "admin" || (user.role === "coach" && user.coachActive !== false));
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
    return ok({ redirectTo: "/coach" });
  } catch (error) {
    return handleRouteError(error);
  }
}
