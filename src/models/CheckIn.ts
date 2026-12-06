import { Schema, model, models, type InferSchemaType } from "mongoose";

/** A client's weekly accountability check-in, with the coach's reply. */
const checkInSchema = new Schema(
  {
    engagementId: { type: Schema.Types.ObjectId, ref: "Engagement", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    week: { type: Number, required: true, min: 1, max: 6 },
    wins: { type: String, required: true, trim: true },
    blockers: { type: String, default: "", trim: true },
    nextSteps: { type: String, required: true, trim: true },
    confidence: { type: Number, min: 1, max: 5, default: 3 },
    coachReply: { type: String, default: "", trim: true },
    repliedAt: { type: Date, default: null },
    repliedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

checkInSchema.index({ engagementId: 1, week: 1 }, { unique: true });

export type CheckInDocument = InferSchemaType<typeof checkInSchema> & { _id: string };

export const CheckIn = models.CheckIn || model("CheckIn", checkInSchema);
