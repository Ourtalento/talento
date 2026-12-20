import { Schema, model, models, type InferSchemaType } from "mongoose";

export const POINTS_REASONS = [
  "tasks_day",
  "proof_approved",
  "streak_7",
  "streak_30",
  "sunday_check_in",
  "class_attended",
  "event_attended",
  "checkout",
  "checkout_returned",
  "adjustment",
] as const;
export type PointsReason = (typeof POINTS_REASONS)[number];

/**
 * One gain or spend of Growth points. The balance is the sum of a person's
 * entries (cached on the user). `key` names the action it was for, so the
 * same action can never earn twice.
 */
const pointsEntrySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    /** Positive for a gain, negative for a spend. */
    amount: { type: Number, required: true },
    reason: { type: String, enum: POINTS_REASONS, required: true },
    /** e.g. "tasks_day:2026-12-20", "proof:<id>", "order:<id>". Unique per person. */
    key: { type: String, required: true },
    /** Lagos day it was earned, for the daily cap. */
    day: { type: String, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    note: { type: String, default: "" },
    /** Who made a manual adjustment. */
    by: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

pointsEntrySchema.index({ userId: 1, key: 1 }, { unique: true });
pointsEntrySchema.index({ userId: 1, createdAt: -1 });
pointsEntrySchema.index({ reason: 1, createdAt: -1 });

export type PointsEntryDocument = InferSchemaType<typeof pointsEntrySchema> & { _id: string };

export const PointsEntry = models.PointsEntry || model("PointsEntry", pointsEntrySchema);
