import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { isOtpValid } from "../../../../lib/otp";
import { hashPassword } from "../../../../lib/password";
import { User } from "../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const otp = String(body.otp ?? "").trim();
    const password = String(body.password ?? "");

    if (!email || !otp || !password) {
      return fail("Email, OTP, and new password are required.");
    }

    if (password.length < 8) {
      return fail("Password must be at least 8 characters.");
    }

    await connectToDatabase();
    const user = await User.findOne({ email });

    if (!user) {
      return fail("Account not found.", 404);
    }

    if (
      !user.resetPasswordOtp?.codeHash ||
      !user.resetPasswordOtp?.expiresAt ||
      user.resetPasswordOtp.expiresAt.getTime() < Date.now() ||
      !isOtpValid(otp, user.resetPasswordOtp.codeHash)
    ) {
      return fail("Invalid or expired OTP.", 400);
    }

    user.passwordHash = await hashPassword(password);
    user.resetPasswordOtp = { codeHash: null, expiresAt: null };
    // The emailed code proves the address, which also finishes a guest's setup.
    if (user.needsPasswordSetup) {
      user.needsPasswordSetup = false;
      user.emailVerified = true;
      user.accountSetupToken = { codeHash: null, expiresAt: null };
    }
    await user.save();

    return ok({ reset: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
