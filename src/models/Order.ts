import { Schema, model, models, type InferSchemaType } from "mongoose";
import { ENGAGEMENT_OFFERS, ENGAGEMENT_PLANS } from "./Engagement";

export const ORDER_OFFERS = [...ENGAGEMENT_OFFERS, "growth_circle", "catalogue"] as const;
export const FULFILMENT_STEPS = ["paid", "packed", "shipped", "delivered"] as const;

const orderItemSchema = new Schema(
  {
    type: { type: String, enum: ["event", "library", "product"], required: true },
    refId: { type: Schema.Types.ObjectId, required: true },
    // The event, Library item or product's slug, for links back to it.
    slug: { type: String, default: "" },
    sku: { type: String, default: "" },
    name: { type: String, required: true },
    variant: { type: String, default: "" },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

/**
 * One Paystack payment: an audit, a Brand Build instalment, a month of
 * Growth Circle (which has no engagement), or an app catalogue basket
 * (event tickets, Library items and merch).
 */
const orderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    engagementId: { type: Schema.Types.ObjectId, ref: "Engagement", default: null, index: true },
    offer: { type: String, enum: ORDER_OFFERS, required: true },
    plan: { type: String, enum: ENGAGEMENT_PLANS, default: "full" },
    instalmentNumber: { type: Number, default: 1 },
    // Growth Circle only: months this payment adds (1 monthly, 12 yearly). Null on other offers.
    circleMonths: { type: Number, default: null },

    // In `currency` (naira, or US dollars for dollar countries).
    // `amount` is what we ask Paystack to charge (after any credit).
    listPrice: { type: Number, required: true },
    creditApplied: { type: Number, default: 0 },
    amount: { type: Number, required: true },
    currency: { type: String, enum: ["NGN", "USD"], default: "NGN" },

    reference: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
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

    // Catalogue orders only.
    items: { type: [orderItemSchema], default: [] },
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    promoCode: { type: String, default: "" },
    // Growth points used (after any promo), and the naira they took off.
    pointsUsed: { type: Number, default: 0, min: 0 },
    pointsDiscount: { type: Number, default: 0, min: 0 },
    // True while the points are taken; false once given back.
    pointsHeld: { type: Boolean, default: false },
    // Bumped each time the points are taken again (a payment after a release).
    pointsCycle: { type: Number, default: 1 },
    // Points that couldn't be taken again when a late payment landed.
    pointsShortfall: { type: Number, default: 0 },
    // Merch: where it goes. The delivery fee is agreed with the buyer and paid on receipt.
    delivery: {
      name: { type: String, default: "" },
      phone: { type: String, default: "" },
      address: { type: String, default: "" },
      area: { type: String, default: "" },
      note: { type: String, default: "" },
    },
    fulfilment: {
      status: { type: String, enum: [...FULFILMENT_STEPS, null], default: null },
      trackingNote: { type: String, default: "" },
      history: { type: [{ status: String, at: Date, _id: false }], default: [] },
    },
    // Stock and event places are held until this time while payment is pending.
    holdExpiresAt: { type: Date, default: null },
    holdReleased: { type: Boolean, default: false },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ offer: 1, status: 1, holdExpiresAt: 1 });
orderSchema.index({ offer: 1, "fulfilment.status": 1, paidAt: -1 });

export type OrderDocument = InferSchemaType<typeof orderSchema> & { _id: string };

export const Order = models.Order || model("Order", orderSchema);
