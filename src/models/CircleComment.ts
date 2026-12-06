import { Schema, model, models, type InferSchemaType } from "mongoose";

const circleCommentSchema = new Schema(
  {
    postId: { type: Schema.Types.ObjectId, ref: "CirclePost", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

export type CircleCommentDocument = InferSchemaType<typeof circleCommentSchema> & { _id: string };

export const CircleComment = models.CircleComment || model("CircleComment", circleCommentSchema);
