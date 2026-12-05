import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendSignupWelcomeEmail } from "../../../../lib/mailer";
import { isOtpValid } from "../../../../lib/otp";
import { setSessionCookie } from "../../../../lib/session";
import { toSessionUser } from "../../../../lib/users";
import { User } from "../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const otp = String(body.otp ?? "").trim();

    if (!email || !otp) {
      return fail("Email and OTP are required.");
    }

    await connectToDatabase();
    const user = await User.findOne({ email });

    if (!user) {
      return fail("Account not found.", 404);
    }

    if (
      !user.verificationOtp?.codeHash ||
      !user.verificationOtp?.expiresAt ||
      user.verificationOtp.expiresAt.getTime() < Date.now() ||
      !isOtpValid(otp, user.verificationOtp.codeHash)
    ) {
      return fail("Invalid or expired OTP.", 400);
    }

    user.emailVerified = true;
    user.verificationOtp = { codeHash: null, expiresAt: null };
    await user.save();

    const pendingOffer = user.pendingOffer?.offer
      ? `/checkout?offer=${user.pendingOffer.offer}&plan=${user.pendingOffer.plan ?? "full"}`
      : null;

    // Consulting clients get their payment confirmation instead of the
    // community welcome email.
    if (user.track !== "consulting") {
      try {
        const origin = new URL(request.url).origin;
        await sendSignupWelcomeEmail({
          email: user.email,
          firstName: user.firstName,
          program: user.program,
          country: user.country,
          dashboardUrl: `${origin}/dashboard`,
        });
      } catch (mailError) {
        console.error("Failed to send signup welcome email", mailError);
      }
    }

    await setSessionCookie(toSessionUser(user.toObject()));

    return ok({
      verified: true,
      redirectTo: pendingOffer ?? (user.track === "consulting" ? "/my-programme" : "/dashboard"),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
