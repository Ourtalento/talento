import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** A saved answer support staff can drop into a reply, like "How to reset your password". */
const supportReplySchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 40 },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    position: { type: Number, default: 0 },
  },
  { timestamps: true }
);

supportReplySchema.index({ position: 1, createdAt: 1 });

export type SupportReplyDocument = InferSchemaType<typeof supportReplySchema>;
export const SupportReply =
  (models.SupportReply as Model<SupportReplyDocument>) || model<SupportReplyDocument>("SupportReply", supportReplySchema);
