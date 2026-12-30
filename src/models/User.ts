import { Schema, model, models, type InferSchemaType } from "mongoose";
import { PLAN_TYPES, PROGRAM_CODES } from "../lib/programs";

const verificationSchema = new Schema(
  {
    codeHash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    role: {
      type: String,
      enum: ["student", "admin", "coach", "mentor", "manager", "support"],
      default: "student",
      required: true,
    },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    phone: { type: String, default: "" },
    country: { type: String, default: "" },
    state: { type: String, default: "" },
    program: {
      type: String,
      enum: PROGRAM_CODES,
      default: "monthly",
    },
    selectedPlanType: {
      type: String,
      enum: [...PLAN_TYPES, null],
      default: null,
    },
    selectedCurrency: {
      type: String,
      enum: ["NGN", "USD", "EUR", null],
      default: null,
    },
    selectedCountry: { type: String, default: "" },
    selectedAmount: { type: Number, default: 0 },
    selectedInitialAmount: { type: Number, default: 0 },
    selectedRenewalAmount: { type: Number, default: 0 },
    billingCycle: {
      type: String,
      enum: [...PLAN_TYPES, null],
      default: null,
    },
    initialAccessMonths: { type: Number, default: 0 },
    paidMonthsCount: { type: Number, default: 0 },
    monthlySubscriptionAmount: { type: Number, default: null },
    subscriptionExpiresAt: { type: Date, default: null },
    subscriptionReminderSent: { type: [String], default: [] },
    accessStartDate: { type: Date, default: null },
    accessEndDate: { type: Date, default: null },
    nextPaymentDueDate: { type: Date, default: null },
    subscriptionStage: {
      type: String,
      enum: ["initial_3_months", "renewal", null],
      default: "initial_3_months",
    },
    trialStartDate: { type: Date, default: null },
    trialEndDate: { type: Date, default: null },
    accessStatus: {
      type: String,
      enum: ["overview_only", "active", "expired", "locked", "trial_module_1", "trial_expired", "paid"],
      default: "overview_only",
    },
    occupation: { type: String, default: "" },
    referral: { type: String, default: "" },
    about: { type: String, default: "" },
    profileImageUrl: { type: String, default: "" },
    profileImagePublicId: { type: String, default: "" },
    // Community (app): a public handle without the "@", the person's city,
    // their one home community, and who may message them directly.
    username: { type: String, default: undefined, lowercase: true, trim: true },
    city: { type: String, default: "" },
    /** Answers from the app's setup questions, for the team to read. */
    setupAnswers: {
      ageRange: { type: String, default: "" },
      dailyMinutes: { type: String, default: "" },
    },
    communitySlug: { type: String, default: null, index: true },
    /** More communities they joined, on top of their focus one (communitySlug). */
    extraCommunities: { type: [String], default: [] },
    messagePrivacy: { type: String, enum: ["everyone", "community", "nobody"], default: "community" },
    // "Unlock with Face ID" in the app, kept with the account so it survives signing out.
    appBiometricUnlock: { type: Boolean, default: false },
    // Growth points: the sum of the person's PointsEntry rows, kept here so
    // checkout can check and take points in one step. Never below zero.
    pointsBalance: { type: Number, default: 0, min: 0 },
    // Daily task pushes from the server: the morning plan, the evening
    // "tasks left" nudge, and the "you've slipped" check-ins.
    reminderPrefs: {
      type: new Schema(
        {
          morning: { type: Boolean, default: true },
          evening: { type: Boolean, default: true },
          streak: { type: Boolean, default: true },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    // Announcements from the team (coach portal). Push off still keeps them in
    // the in-app inbox; email off also honours the email's unsubscribe link.
    announcementPrefs: {
      type: new Schema(
        {
          push: { type: Boolean, default: true },
          email: { type: Boolean, default: true },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
    emailVerified: { type: Boolean, default: false },
    paymentStatus: { type: Boolean, default: false },
    paymentConfirmationEmailSent: { type: Boolean, default: false },
    lastPaymentConfirmationEmailSentAt: { type: Date, default: null },
    paymentReferences: { type: [String], default: [] },
    // Coaches deliver consulting engagements. The lead coach (the CEO) sees
    // every client and manages the coaching team.
    isLeadCoach: { type: Boolean, default: false },
    coachActive: { type: Boolean, default: true },
    // "community" = membership (existing members, Europe). "consulting" = bought
    // or signed up for an Audit / Brand Build.
    track: {
      type: String,
      enum: ["community", "consulting"],
      default: "community",
    },
    // The offer chosen at signup, so checkout can resume after email verification.
    pendingOffer: {
      type: new Schema(
        {
          offer: { type: String, enum: ["audit", "brand_build", "growth_circle"] },
          plan: { type: String, enum: ["full", "instalments"], default: "full" },
        },
        { _id: false }
      ),
      default: null,
    },
    onboardingStatus: {
      type: String,
      enum: ["not_required", "pending", "submitted", "approved", "rejected"],
      default: "not_required",
    },
    verificationOtp: { type: verificationSchema, default: () => ({}) },
    resetPasswordOtp: { type: verificationSchema, default: () => ({}) },
    // Clients who paid without an account get an emailed link to set a password.
    needsPasswordSetup: { type: Boolean, default: false },
    // Set when the person deletes their account from the app. Their personal
    // details are wiped; payment records stay for the accounts.
    deletedAt: { type: Date, default: null },
    /** Set by an admin: the person can't sign in or use the app until it's cleared. */
    suspendedAt: { type: Date, default: null },
    suspendedReason: { type: String, default: "", trim: true, maxlength: 300 },
    /** Sessions started before this time no longer count ("sign out everywhere"). */
    sessionsRevokedAt: { type: Date, default: null },
    /** Last time the website or the app saw this person, updated at most every few minutes. */
    lastSeenAt: { type: Date, default: null, index: true },
    accountSetupToken: { type: verificationSchema, default: () => ({}) },
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });
userSchema.index({ username: 1 }, { unique: true, sparse: true });
userSchema.index({ program: 1 });
userSchema.index({ selectedPlanType: 1 });
userSchema.index({ paymentStatus: 1 });
userSchema.index({ accessStatus: 1 });
userSchema.index({ onboardingStatus: 1 });
userSchema.index({ subscriptionExpiresAt: 1 });

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: string;
};

export const User = models.User || model("User", userSchema);
