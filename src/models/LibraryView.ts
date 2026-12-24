import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * Who opened a Library item, how often, and how far they got. One row per
 * person per item; progress only goes up.
 */
const libraryViewSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, ref: "LibraryItem", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    opens: { type: Number, default: 0 },
    firstOpenedAt: { type: Date, default: null },
    lastOpenedAt: { type: Date, default: null },
    // 0–100: how far through the video, book or course.
    progress: { type: Number, default: 0, min: 0, max: 100 },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

libraryViewSchema.index({ itemId: 1, userId: 1 }, { unique: true });

export type LibraryViewDocument = InferSchemaType<typeof libraryViewSchema> & { _id: string };

export const LibraryView = models.LibraryView || model("LibraryView", libraryViewSchema);
