import { SUSPENDED_MESSAGE } from "../../../../lib/account-security";
import { recordSignIn } from "../../../../lib/audit";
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
      await recordSignIn({ surface: "website", email, ok: false, reason: "no such account", request });
      return fail("Invalid email or password.", 401);
    }

    // Paid without an account and hasn't chosen a password yet.
    if (user.needsPasswordSetup) {
      return fail("Set up your dashboard first. We emailed you a link when you paid.", 403, {
        setupRequired: true,
        email: user.email,
      });
    }

    const passwordMatches = await comparePassword(password, user.passwordHash);
    if (!passwordMatches) {
      await recordSignIn({ surface: "website", email, user, ok: false, reason: "wrong password", request });
      return fail("Invalid email or password.", 401);
    }

    if (user.suspendedAt || user.deletedAt) {
      await recordSignIn({ surface: "website", email, user, ok: false, reason: "suspended", request });
      return fail(SUSPENDED_MESSAGE, 403);
    }

    if (!user.emailVerified) {
      return fail("Verify your email before logging in.", 403, {
        verificationRequired: true,
        email: user.email,
      });
    }

    await setSessionCookie(toSessionUser(user.toObject()));
    await recordSignIn({ surface: "website", email, user, ok: true, request });

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    return handleRouteError(error);
  }
}
