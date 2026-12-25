import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * A record of each automatic task push (morning plan, evening nudge, slipping
 * check-in), so the daily jobs never send the same one twice even if they run
 * again, and the check-ins can space themselves out.
 */
const nudgeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["morning", "evening", "slipping", "quiet", "noon", "afternoon", "six", "night", "new-year"], required: true },
    /** The Lagos day it was for. */
    day: { type: String, required: true },
  },
  { timestamps: true }
);

nudgeSchema.index({ userId: 1, kind: 1, day: 1 }, { unique: true });
nudgeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 60 });

export type NudgeDocument = InferSchemaType<typeof nudgeSchema>;
export const Nudge = (models.Nudge as Model<NudgeDocument>) || model<NudgeDocument>("Nudge", nudgeSchema);
