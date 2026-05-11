import { Schema, model, models, type InferSchemaType } from "mongoose";

const onboardingApplicationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["submitted", "approved", "rejected"],
      default: "submitted",
      index: true,
    },
    personal: {
      fullName: { type: String, required: true, trim: true },
      age: { type: String, required: true, trim: true },
      gender: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      whatsapp: { type: String, required: true, trim: true },
      stateOfOrigin: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      heardAbout: { type: String, required: true, trim: true },
    },
    academic: {
      institution: { type: String, required: true, trim: true },
      courseOfStudy: { type: String, required: true, trim: true },
      currentLevel: { type: String, required: true, trim: true },
      graduationYear: { type: String, required: true, trim: true },
      schoolStatus: { type: String, required: true, trim: true },
    },
    direction: {
      clarityScore: { type: String, required: true, trim: true },
      currentLifeDescription: { type: String, required: true, trim: true },
      helpAdvice: { type: String, required: true, trim: true },
      developmentArea: { type: String, required: true, trim: true },
      stoppedBuilding: { type: String, required: true, trim: true },
    },
    commitment: {
      whyCore: { type: String, required: true, trim: true },
      hoursPerWeek: { type: String, required: true, trim: true },
      accountabilityMeaning: { type: String, required: true, trim: true },
      inconsistencyReason: { type: String, required: true, trim: true },
      internetAccess: { type: String, required: true, trim: true },
    },
    future: {
      threeYearLife: { type: String, required: true, trim: true },
      underestimatedTrait: { type: String, required: true, trim: true },
      extraContext: { type: String, default: "", trim: true },
      confirmations: [{ type: String, required: true, trim: true }],
    },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

onboardingApplicationSchema.index({ createdAt: -1 });

export type OnboardingApplicationDocument = InferSchemaType<
  typeof onboardingApplicationSchema
> & {
  _id: string;
};

export const OnboardingApplication =
  models.OnboardingApplication ||
  model("OnboardingApplication", onboardingApplicationSchema);
