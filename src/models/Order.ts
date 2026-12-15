import { Schema, model, models, type InferSchemaType } from "mongoose";
import { ENGAGEMENT_OFFERS, ENGAGEMENT_PLANS } from "./Engagement";

export const ORDER_OFFERS = [...ENGAGEMENT_OFFERS, "growth_circle"] as const;

/**
 * One Paystack payment: an audit, a Brand Build instalment, or a month of
 * Growth Circle (which has no engagement).
 */
const orderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    engagementId: { type: Schema.Types.ObjectId, ref: "Engagement", default: null, index: true },
    offer: { type: String, enum: ORDER_OFFERS, required: true },
    plan: { type: String, enum: ENGAGEMENT_PLANS, default: "full" },
    instalmentNumber: { type: Number, default: 1 },

    // In `currency` (naira, or US dollars for dollar countries).
    // `amount` is what we ask Paystack to charge (after any credit).
    listPrice: { type: Number, required: true },
    creditApplied: { type: Number, default: 0 },
    amount: { type: Number, required: true },
    currency: { type: String, enum: ["NGN", "USD"], default: "NGN" },

    reference: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      index: true,
    },
    paidAt: { type: Date, default: null },
    // "manual": the client pays by transfer over WhatsApp and the team confirms it.
    method: { type: String, enum: ["paystack", "manual"], default: "paystack", index: true },
    confirmedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    // Lets a client who checked out without an account see their confirmation page.
    guestTokenHash: { type: String, default: null },
    // Set when the audit credit was already used by the time payment landed.
    creditConflict: { type: Boolean, default: false },
    confirmationEmailSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export type OrderDocument = InferSchemaType<typeof orderSchema> & { _id: string };

export const Order = models.Order || model("Order", orderSchema);
