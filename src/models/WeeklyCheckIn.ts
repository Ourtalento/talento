import { Schema, model, models, type InferSchemaType } from "mongoose";

/** A member's Sunday check-in from the app: how the week went and next week's focus. */
const weeklyCheckInSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // Monday of the week it covers, "YYYY-MM-DD" (Lagos).
    weekOf: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    mood: { type: String, enum: ["rough", "meh", "okay", "good", "great"], required: true },
    energy: { type: String, enum: ["low", "steady", "high"], required: true },
    wins: { type: String, default: "", trim: true, maxlength: 1000 },
    blockers: { type: String, default: "", trim: true, maxlength: 1000 },
    focus: { type: [String], default: [] },
    coachReply: { type: String, default: "", trim: true },
    repliedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    repliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

weeklyCheckInSchema.index({ userId: 1, weekOf: 1 }, { unique: true });

export type WeeklyCheckInDocument = InferSchemaType<typeof weeklyCheckInSchema> & { _id: string };

export const WeeklyCheckIn = models.WeeklyCheckIn || model("WeeklyCheckIn", weeklyCheckInSchema);
