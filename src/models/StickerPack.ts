import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * A set of chat stickers. The default pack is everyone's; the team can add
 * more and publish or hide them from the admin.
 */
const stickerSchema = new Schema({
  url: { type: String, required: true },
  publicId: { type: String, default: "" },
  label: { type: String, default: "", maxlength: 60 },
  // Emoji or words to find it by, like "🙏" or "thanks".
  tags: { type: [String], default: [] },
});

const stickerPackSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    isDefault: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    stickers: { type: [stickerSchema], default: [] },
  },
  { timestamps: true }
);

export type StickerPackDocument = InferSchemaType<typeof stickerPackSchema> & { _id: string };

export const StickerPack = models.StickerPack || model("StickerPack", stickerPackSchema);
