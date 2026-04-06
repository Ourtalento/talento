import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { comparePassword } from "../../../../lib/password";
import { setSessionCookie } from "../../../../lib/session";
import { toSessionUser, sanitizeUser } from "../../../../lib/users";
import { User } from "../../../../models/User";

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

    if (!user || user.role !== "student") {
      return fail("Invalid email or password.", 401);
    }

    const passwordMatches = await comparePassword(password, user.passwordHash);
    if (!passwordMatches) {
      return fail("Invalid email or password.", 401);
    }

    if (!user.emailVerified) {
      return fail("Please verify your email before logging in.", 403, {
        verificationRequired: true,
        email: user.email,
      });
    }

    await setSessionCookie(toSessionUser(user.toObject()));

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    return handleRouteError(error);
  }
}
