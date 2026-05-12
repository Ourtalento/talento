import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import {
  sendSignupWelcomeEmail,
  sendVerificationOtpEmail,
} from "../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../lib/otp";
import {
  OCCUPATIONS,
  PROGRAM_MAP,
  REFERRALS,
  isNigerianCountry,
} from "../../../../lib/programs";
import { hashPassword } from "../../../../lib/password";
import { setSessionCookie } from "../../../../lib/session";
import { getSiteSettings } from "../../../../lib/site-settings";
import { toSessionUser } from "../../../../lib/users";
import { User } from "../../../../models/User";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const firstName = String(body.firstName ?? "").trim();
    const lastName = String(body.lastName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const phone = String(body.phone ?? "").trim();
    const country = String(body.country ?? "").trim();
    const state = String(body.state ?? "").trim();
    const program = String(body.program ?? "").trim();
    const occupation = String(body.occupation ?? "").trim();
    const referral = String(body.referral ?? "").trim();
    const about = String(body.about ?? "").trim();

    if (
      !firstName ||
      !lastName ||
      !email ||
      !password ||
      !phone ||
      !country ||
      !program ||
      !occupation ||
      !referral ||
      !about
    ) {
      return fail("Please fill all required fields.");
    }

    if (!PROGRAM_MAP[program as keyof typeof PROGRAM_MAP]) {
      return fail("Selected program is invalid.");
    }

    if (!OCCUPATIONS.includes(occupation as (typeof OCCUPATIONS)[number])) {
      return fail("Selected occupation is invalid.");
    }

    if (!REFERRALS.includes(referral as (typeof REFERRALS)[number])) {
      return fail("Selected referral source is invalid.");
    }

    if (password.length < 8) {
      return fail("Password must be at least 8 characters.");
    }

    await connectToDatabase();
    const settings = await getSiteSettings();

    if (
      program === "core" &&
      isNigerianCountry(country) &&
      !settings.nigerianFreeProgramEnabled
    ) {
      return fail("The free program is not currently available in Nigeria.");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return fail("An account with this email already exists.", 409);
    }

    const otp = generateOtp();
    const onboardingStatus =
      program === "core" && isNigerianCountry(country) ? "pending" : "not_required";
    const user = await User.create({
      role: "student",
      firstName,
      lastName,
      email,
      passwordHash: await hashPassword(password),
      phone,
      country,
      state,
      program,
      occupation,
      referral,
      about,
      emailVerified: false,
      paymentStatus: false,
      onboardingStatus,
      verificationOtp: {
        codeHash: hashToken(otp),
        expiresAt: getOtpExpiry(),
      },
    });

    try {
      await sendVerificationOtpEmail(email, otp);
    } catch (mailError) {
      console.error("Failed to send verification OTP", mailError);
    }

    try {
      const origin = new URL(request.url).origin;
      await sendSignupWelcomeEmail({
        email,
        firstName,
        program,
        country,
        dashboardUrl: `${origin}/dashboard`,
      });
    } catch (mailError) {
      console.error("Failed to send signup welcome email", mailError);
    }

    await setSessionCookie(toSessionUser(user.toObject()));

    return ok(
      {
        id: user._id.toString(),
        email,
        verificationRequired: true,
      },
      201
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
