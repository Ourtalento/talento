import { Schema, model, models, type InferSchemaType } from "mongoose";

/** One person's access to one paid Library item: bought, or a gift from the team. */
const entitlementSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    itemId: { type: Schema.Types.ObjectId, ref: "LibraryItem", required: true, index: true },
    source: { type: String, enum: ["purchase", "gift"], default: "purchase" },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    grantedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

entitlementSchema.index({ userId: 1, itemId: 1 }, { unique: true });

export type EntitlementDocument = InferSchemaType<typeof entitlementSchema> & { _id: string };

export const Entitlement = models.Entitlement || model("Entitlement", entitlementSchema);
