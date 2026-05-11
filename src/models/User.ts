import { Schema, model, models, type InferSchemaType } from "mongoose";
import { PROGRAMS } from "../lib/programs";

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
      enum: ["student", "admin"],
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
      enum: PROGRAMS.map((program) => program.code),
      default: "core",
    },
    occupation: { type: String, default: "" },
    referral: { type: String, default: "" },
    about: { type: String, default: "" },
    profileImageUrl: { type: String, default: "" },
    profileImagePublicId: { type: String, default: "" },
    emailVerified: { type: Boolean, default: false },
    paymentStatus: { type: Boolean, default: false },
    onboardingStatus: {
      type: String,
      enum: ["not_required", "pending", "submitted", "approved", "rejected"],
      default: "not_required",
    },
    verificationOtp: { type: verificationSchema, default: () => ({}) },
    resetPasswordOtp: { type: verificationSchema, default: () => ({}) },
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });
userSchema.index({ program: 1 });
userSchema.index({ paymentStatus: 1 });
userSchema.index({ onboardingStatus: 1 });

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: string;
};

export const User = models.User || model("User", userSchema);
