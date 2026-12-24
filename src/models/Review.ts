import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * A star rating, with an optional few words, for a Library item or a store
 * product. One per person per item; they can change it. The team can hide one.
 */
const reviewSchema = new Schema(
  {
    kind: { type: String, enum: ["library", "product"], required: true },
    itemId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, default: "", maxlength: 1000 },
    hiddenAt: { type: Date, default: null },
    hiddenBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

reviewSchema.index({ kind: 1, itemId: 1, userId: 1 }, { unique: true });
reviewSchema.index({ kind: 1, itemId: 1, hiddenAt: 1, updatedAt: -1 });

export type ReviewDocument = InferSchemaType<typeof reviewSchema> & { _id: string };

export const Review = models.Review || model("Review", reviewSchema);
