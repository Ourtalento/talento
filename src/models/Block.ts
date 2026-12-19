import { Schema, model, models, type InferSchemaType } from "mongoose";

/** One person blocking another: no direct messages either way, and their group messages are hidden. */
const blockSchema = new Schema(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    blockedId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true }
);

blockSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });

export type BlockDocument = InferSchemaType<typeof blockSchema> & { _id: string };

export const Block = models.Block || model("Block", blockSchema);
