import { AppApiError, issueAppTokens } from "../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { toAppUser } from "../../../../../../lib/app-users";
import { connectToDatabase } from "../../../../../../lib/db";
import { ok } from "../../../../../../lib/http";
import { isOtpValid } from "../../../../../../lib/otp";
import { User } from "../../../../../../models/User";

/** Confirms the emailed code and signs the app in. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const email = String(body.email ?? "").trim().toLowerCase();
    const code = String(body.code ?? "").trim();
    const device = String(body.device ?? "");

    if (!email || !code) throw new AppApiError("Enter the code we emailed you.");

    await connectToDatabase();
    const user = await User.findOne({ email, deletedAt: null });
    const otp = user?.verificationOtp;

    if (
      !user ||
      !otp?.codeHash ||
      !otp.expiresAt ||
      otp.expiresAt.getTime() < Date.now() ||
      !isOtpValid(code, otp.codeHash)
    ) {
      throw new AppApiError("That code is wrong or has expired. Request a new one.", 400);
    }

    user.emailVerified = true;
    user.verificationOtp = { codeHash: null, expiresAt: null };
    await user.save();

    const plain = user.toObject();
    return ok({ tokens: await issueAppTokens(plain, device), user: await toAppUser(plain) });
  } catch (error) {
    return handleAppError(error);
  }
}
