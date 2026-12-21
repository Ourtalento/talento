import { SUSPENDED_MESSAGE } from "../../../../../../lib/account-security";
import { recordSignIn } from "../../../../../../lib/audit";
import { AppApiError, issueAppTokens } from "../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { toAppUser } from "../../../../../../lib/app-users";
import { connectToDatabase } from "../../../../../../lib/db";
import { ok } from "../../../../../../lib/http";
import { comparePassword } from "../../../../../../lib/password";
import { User } from "../../../../../../models/User";

const WRONG = "That email and password don't match.";

/** Email and password sign-in for the app. Works for every account on the website. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const device = String(body.device ?? "");

    if (!email || !password) throw new AppApiError("Enter your email and password.");

    await connectToDatabase();
    const user = await User.findOne({ email, deletedAt: null });
    if (!user) {
      await recordSignIn({ surface: "app", email, ok: false, reason: "no such account", request });
      throw new AppApiError(WRONG, 401);
    }

    // Paid on the website without an account and never chose a password.
    if (user.needsPasswordSetup) {
      throw new AppApiError("Choose a password first: tap “Forgot password” and we'll email you a code.", 403, {
        passwordSetupRequired: true,
        email: user.email,
      });
    }

    if (!(await comparePassword(password, user.passwordHash))) {
      await recordSignIn({ surface: "app", email, user, ok: false, reason: "wrong password", request });
      throw new AppApiError(WRONG, 401);
    }

    if (user.suspendedAt) {
      await recordSignIn({ surface: "app", email, user, ok: false, reason: "suspended", request });
      throw new AppApiError(SUSPENDED_MESSAGE, 403);
    }

    if (!user.emailVerified) {
      throw new AppApiError("Confirm your email first. We can send you a new code.", 403, {
        verificationRequired: true,
        email: user.email,
      });
    }

    const plain = user.toObject();
    await recordSignIn({ surface: "app", email, user, ok: true, request });
    return ok({ tokens: await issueAppTokens(plain, device), user: await toAppUser(plain) });
  } catch (error) {
    return handleAppError(error);
  }
}
