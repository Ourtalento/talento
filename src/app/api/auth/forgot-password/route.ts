import { connectToDatabase } from "../../../../lib/db";
import { ok, handleRouteError } from "../../../../lib/http";
import { sendPasswordResetOtpEmail } from "../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../lib/otp";
import { User } from "../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email) {
      return ok({ sent: true });
    }

    await connectToDatabase();
    const user = await User.findOne({ email });

    if (user) {
      const otp = generateOtp();
      user.resetPasswordOtp = {
        codeHash: hashToken(otp),
        expiresAt: getOtpExpiry(),
      };
      await user.save();

      try {
        await sendPasswordResetOtpEmail(email, otp);
      } catch (mailError) {
        console.error("Failed to send password reset OTP", mailError);
      }
    }

    return ok({ sent: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
