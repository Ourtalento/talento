import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * A comment under a Library video or audio, for everyone who can open it to
 * read. The writer or the team can remove it; removed ones stay for the record.
 */
const libraryCommentSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    text: { type: String, required: true, maxlength: 1000 },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

libraryCommentSchema.index({ itemId: 1, deletedAt: 1, createdAt: -1 });

export type LibraryCommentDocument = InferSchemaType<typeof libraryCommentSchema> & { _id: string };

export const LibraryComment = models.LibraryComment || model("LibraryComment", libraryCommentSchema);
