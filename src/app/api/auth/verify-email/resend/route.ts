import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../lib/http";
import { sendVerificationOtpEmail } from "../../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../../lib/otp";
import { User } from "../../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email) {
      return fail("Email is required.");
    }

    await connectToDatabase();
    const user = await User.findOne({ email });

    if (!user) {
      return fail("Account not found.", 404);
    }

    if (user.emailVerified) {
      return fail("This account is already verified.", 400);
    }

    const otp = generateOtp();
    user.verificationOtp = {
      codeHash: hashToken(otp),
      expiresAt: getOtpExpiry(),
    };
    await user.save();

    await sendVerificationOtpEmail(email, otp);

    return ok({ resent: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
