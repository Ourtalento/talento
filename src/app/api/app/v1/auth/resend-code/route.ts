import { AppApiError } from "../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { connectToDatabase } from "../../../../../../lib/db";
import { ok } from "../../../../../../lib/http";
import { sendVerificationOtpEmail } from "../../../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../../../lib/otp";
import { User } from "../../../../../../models/User";

/** Emails a fresh verification code. Answers the same whether or not the email exists. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email) throw new AppApiError("Enter your email.");

    await connectToDatabase();
    const user = await User.findOne({ email, deletedAt: null });

    if (user && !user.emailVerified) {
      const otp = generateOtp();
      user.verificationOtp = { codeHash: hashToken(otp), expiresAt: getOtpExpiry() };
      await user.save();
      try {
        await sendVerificationOtpEmail(email, otp);
      } catch (mailError) {
        console.error("Failed to send verification OTP", mailError);
      }
    }

    return ok({ sent: true });
  } catch (error) {
    return handleAppError(error);
  }
}
