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
      return fail("Invalid email or password.", 401);
    }

    await setSessionCookie(toSessionUser({ ...user.toObject(), emailVerified: true }));
    return ok({ redirectTo: "/coach" });
  } catch (error) {
    return handleRouteError(error);
  }
}
