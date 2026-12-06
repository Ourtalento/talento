import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * Growth Circle membership. Paid months and complimentary months (from Brand
 * Build) both extend `accessEndsAt`.
 */
const membershipSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    accessEndsAt: { type: Date, default: null, index: true },
    startedAt: { type: Date, default: null },
    paidMonths: { type: Number, default: 0 },
    complimentaryMonths: { type: Number, default: 0 },
    lastPaidAt: { type: Date, default: null },
    // Engagements whose included months were already granted, so a Brand Build
    // completed twice never grants twice.
    grantedFrom: { type: [Schema.Types.ObjectId], default: [] },
    // One-off reminder keys for the current period, e.g. "renew_3_days:2027-02-01".
    emailsSent: { type: [String], default: [] },
  },
  { timestamps: true }
);

export type MembershipDocument = InferSchemaType<typeof membershipSchema> & { _id: string };

export const Membership = models.Membership || model("Membership", membershipSchema);
