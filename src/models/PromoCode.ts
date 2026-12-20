import { Schema, model, models, type InferSchemaType } from "mongoose";

/** A merch discount: a percentage or a fixed naira amount, with dates and a usage limit. */
const promoCodeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    kind: { type: String, enum: ["percent", "fixed"], required: true },
    value: { type: Number, required: true, min: 1 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    // 0 = no limit.
    maxUses: { type: Number, default: 0, min: 0 },
    uses: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type PromoCodeDocument = InferSchemaType<typeof promoCodeSchema> & { _id: string };

export const PromoCode = models.PromoCode || model("PromoCode", promoCodeSchema);
