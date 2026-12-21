import { SUSPENDED_MESSAGE } from "../../../../../lib/account-security";
import { recordSignIn } from "../../../../../lib/audit";
import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { comparePassword } from "../../../../../lib/password";
import { setSessionCookie } from "../../../../../lib/session";
import { toSessionUser, sanitizeUser } from "../../../../../lib/users";
import { User } from "../../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return fail("Email and password are required.");
    }

    await connectToDatabase();
    const user = await User.findOne({ email });

    if (!user || user.role !== "admin") {
      await recordSignIn({ surface: "admin", email, ok: false, reason: user ? "not an admin" : "no such account", request });
      return fail("Invalid admin credentials.", 401);
    }

    const passwordMatches = await comparePassword(password, user.passwordHash);
    if (!passwordMatches) {
      await recordSignIn({ surface: "admin", email, user, ok: false, reason: "wrong password", request });
      return fail("Invalid admin credentials.", 401);
    }

    if (user.suspendedAt || user.deletedAt) {
      await recordSignIn({ surface: "admin", email, user, ok: false, reason: "suspended", request });
      return fail(SUSPENDED_MESSAGE, 403);
    }

    await recordSignIn({ surface: "admin", email, user, ok: true, request });

    await setSessionCookie(toSessionUser(user.toObject()));

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    return handleRouteError(error);
  }
}
