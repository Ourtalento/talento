import { connectToDatabase } from "../../../../lib/db";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { sendVerificationOtpEmail } from "../../../../lib/mailer";
import { generateOtp, getOtpExpiry, hashToken } from "../../../../lib/otp";
import {
  OCCUPATIONS,
  PROGRAMS,
  REFERRALS,
  getPlanConfig,
  getPricingRegion,
  isPlanType,
} from "../../../../lib/programs";
import { isCheckoutOffer, isEngagementPlan } from "../../../../lib/consulting";
import { hashPassword } from "../../../../lib/password";
import { setSessionCookie } from "../../../../lib/session";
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
    const program = String(body.program ?? body.selectedPlanType ?? "").trim();
    const occupation = String(body.occupation ?? "").trim();
    const referral = String(body.referral ?? "").trim();
    const about = String(body.about ?? "").trim();
    const offer = body.offer;
    const offerPlan = body.offerPlan ?? "full";

    // Consulting signups (Audit / Brand Build) only need the essentials.
    if (offer !== undefined && offer !== null && offer !== "") {
      if (!isCheckoutOffer(offer) || !isEngagementPlan(offerPlan)) {
        return fail("Selected offer is invalid.");
      }
      if (!firstName || !lastName || !email || !password || !phone || !country) {
        return fail("Please fill all required fields.");
      }
      if (password.length < 8) {
        return fail("Password must be at least 8 characters.");
      }

      await connectToDatabase();
      if (await User.findOne({ email })) {
        return fail("An account with this email already exists.", 409);
      }

      const otp = generateOtp();
      const user = await User.create({
        role: "student",
        firstName,
        lastName,
        email,
        passwordHash: await hashPassword(password),
        phone,
        country,
        state,
        referral,
        track: "consulting",
        pendingOffer: { offer, plan: offer === "brand_build" ? offerPlan : "full" },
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

      await setSessionCookie(toSessionUser(user.toObject()));
      return ok({ id: user._id.toString(), email, verificationRequired: true }, 201);
    }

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

    if (!isPlanType(program) || !PROGRAMS.some((option) => option.code === program)) {
      return fail("Selected plan is invalid.");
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

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return fail("An account with this email already exists.", 409);
    }

    const otp = generateOtp();
    const selectedCountry = country;
    // Nigeria now has a single community plan (Growth Circle, monthly).
    const planType = getPricingRegion(selectedCountry) === "NG" ? "monthly" : program;
    const selectedPlan = getPlanConfig(planType, selectedCountry);
    if (!selectedPlan) return fail("Selected plan is invalid.");

    const user = await User.create({
      role: "student",
      firstName,
      lastName,
      email,
      passwordHash: await hashPassword(password),
      phone,
      country,
      state,
      program: planType,
      selectedPlanType: planType,
      selectedCurrency: selectedPlan.currency,
      selectedCountry,
      selectedAmount: selectedPlan.initialAmount,
      selectedInitialAmount: selectedPlan.initialAmount,
      selectedRenewalAmount: selectedPlan.renewalAmount,
      billingCycle: planType,
      initialAccessMonths: selectedPlan.initialCycleMonths,
      paidMonthsCount: 0,
      monthlySubscriptionAmount: selectedPlan.renewalAmount,
      subscriptionStage: "initial_3_months",
      occupation,
      referral,
      about,
      emailVerified: false,
      paymentStatus: false,
      accessStatus: "overview_only",
      onboardingStatus: "not_required",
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
