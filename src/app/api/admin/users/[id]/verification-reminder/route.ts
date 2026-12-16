import { connectToDatabase } from "../../../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../../../lib/http";
import { sendVerificationReminderEmail } from "../../../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../../../lib/otp";
import { requireAdminUser } from "../../../../../../lib/server-auth";
import { getSiteUrl } from "../../../../../../lib/subscriptions";
import { User } from "../../../../../../models/User";

// A reminder may sit in an inbox for a while, so its code lasts a day.
const REMINDER_CODE_MINUTES = 24 * 60;

/** Email an unverified student a fresh code and a link to the verify page. */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    await requireAdminUser();
    const { id } = await context.params;

    const user = await User.findById(id);
    if (!user || user.role !== "student") return fail("Student not found.", 404);
    if (user.emailVerified) return fail("This email is already verified.", 400);

    const otp = generateOtp();
    user.verificationOtp = {
      codeHash: hashToken(otp),
      expiresAt: getOtpExpiry(REMINDER_CODE_MINUTES),
    };
    await user.save();

    try {
      await sendVerificationReminderEmail({
        email: user.email,
        firstName: user.firstName ?? "",
        otp,
        verifyUrl: `${getSiteUrl()}/verify-email?email=${encodeURIComponent(user.email)}`,
      });
    } catch (mailError) {
      console.error("Verification reminder failed to send", mailError);
      return fail("The email could not be sent. Check the mail server settings and try again.", 502);
    }

    return ok({ sent: true });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }
    return handleRouteError(error);
  }
}
