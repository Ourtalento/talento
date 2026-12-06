import { Schema, model, models, type InferSchemaType } from "mongoose";

export const CIRCLE_CATEGORIES = ["win", "question", "opportunity", "accountability", "announcement"] as const;
export type CircleCategory = (typeof CIRCLE_CATEGORIES)[number];

/** A post in the Growth Circle feed. Body is plain text, never HTML. */
const circlePostSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    category: { type: String, enum: CIRCLE_CATEGORIES, default: "win", index: true },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    linkUrl: { type: String, default: "", trim: true },
    pinned: { type: Boolean, default: false, index: true },
    likeUserIds: { type: [Schema.Types.ObjectId], default: [] },
    commentCount: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

circlePostSchema.index({ deletedAt: 1, pinned: -1, createdAt: -1 });

export type CirclePostDocument = InferSchemaType<typeof circlePostSchema> & { _id: string };

export const CirclePost = models.CirclePost || model("CirclePost", circlePostSchema);
