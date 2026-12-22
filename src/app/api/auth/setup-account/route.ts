import { connectToDatabase } from "../../../../lib/db";
import { findUserBySetupToken } from "../../../../lib/guest-checkout";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { hashPassword } from "../../../../lib/password";
import { setSessionCookie } from "../../../../lib/session";
import { canUsePortal, portalHome } from "../../../../lib/staff";
import { toSessionUser } from "../../../../lib/users";

/** A client who paid without an account sets their password and is signed in. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = String(body.token ?? "").trim();
    const password = String(body.password ?? "");

    if (password.length < 8) return fail("Use at least 8 characters for your password.");

    await connectToDatabase();
    const user = await findUserBySetupToken(token);
    // Members who paid without an account, and team members an admin invited.
    if (!user || user.role === "admin" || (user.role !== "student" && !canUsePortal(user))) {
      return fail("This link has expired or was already used. Ask for a new one below.", 400, { expired: true });
    }

    user.passwordHash = await hashPassword(password);
    // The link was emailed to them, so the address is theirs.
    user.emailVerified = true;
    user.needsPasswordSetup = false;
    user.accountSetupToken = { codeHash: null, expiresAt: null };
    await user.save();

    await setSessionCookie(toSessionUser(user.toObject()));
    return ok({ redirectTo: user.role === "student" ? "/dashboard" : portalHome(user.role) });
  } catch (error) {
    return handleRouteError(error);
  }
}
