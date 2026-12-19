import { AppApiError } from "../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { connectToDatabase } from "../../../../../../lib/db";
import { ok } from "../../../../../../lib/http";
import { sendVerificationOtpEmail } from "../../../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../../../lib/otp";
import { hashPassword } from "../../../../../../lib/password";
import { User } from "../../../../../../models/User";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Creates an account from the app and emails a 6-digit code. Tokens are
 * issued once the code is confirmed (verify-email). App members join the
 * Growth Circle, so they get the same account type as Growth Circle buyers
 * on the website.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const country = String(body.country ?? "").trim();

    if (!firstName || !lastName || !email || !password) {
      throw new AppApiError("Enter your name, email and a password.");
    }
    if (!EMAIL.test(email)) throw new AppApiError("Enter a valid email address.");
    if (password.length < 8) throw new AppApiError("Use at least 8 characters for your password.");

    await connectToDatabase();
    if (await User.exists({ email })) {
      throw new AppApiError("An account with this email already exists. Log in instead.", 409, {
        accountExists: true,
      });
    }

    const otp = generateOtp();
    await User.create({
      role: "student",
      firstName,
      lastName,
      email,
      passwordHash: await hashPassword(password),
      country,
      track: "consulting",
      emailVerified: false,
      paymentStatus: false,
      accessStatus: "overview_only",
      onboardingStatus: "not_required",
      verificationOtp: { codeHash: hashToken(otp), expiresAt: getOtpExpiry() },
    });

    try {
      await sendVerificationOtpEmail(email, otp);
    } catch (mailError) {
      console.error("Failed to send verification OTP", mailError);
    }

    return ok({ email, verificationRequired: true }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
