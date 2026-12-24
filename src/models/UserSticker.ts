import { Schema, model, models, type InferSchemaType } from "mongoose";

/** A sticker someone saved to "My stickers": from a chat, or made from their own photo. */
const userStickerSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    url: { type: String, required: true },
    publicId: { type: String, default: "" },
  },
  { timestamps: true }
);

userStickerSchema.index({ userId: 1, url: 1 }, { unique: true });

export type UserStickerDocument = InferSchemaType<typeof userStickerSchema> & { _id: string };

export const UserSticker = models.UserSticker || model("UserSticker", userStickerSchema);
