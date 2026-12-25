import { Schema, model, models, type InferSchemaType } from "mongoose";

export const MESSAGE_KINDS = ["text", "commit", "photo", "resource", "voice", "video", "sticker"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

/** One chat message. Text is plain, never HTML. Removed messages keep a stub. */
const messageSchema = new Schema(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: MESSAGE_KINDS, default: "text" },
    text: { type: String, default: "", trim: true, maxlength: 2000 },
    photo: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 },
    },
    /** A voice note: an audio file in chat storage and how long it plays. */
    audio: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      durationMs: { type: Number, default: 0 },
    },
    /** A video from their phone, with a poster frame for the bubble. */
    video: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
      thumbnailUrl: { type: String, default: "" },
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 },
      durationMs: { type: Number, default: 0 },
    },
    /** A sticker: shown big, without a bubble. */
    sticker: {
      url: { type: String, default: "" },
      packId: { type: Schema.Types.ObjectId, ref: "StickerPack", default: null },
    },
    resource: {
      title: { type: String, default: "" },
      meta: { type: String, default: "" },
      href: { type: String, default: "" },
      // The Library item's cover, so a shared video shows its picture.
      imageUrl: { type: String, default: "" },
    },
    // The phone's own id for a message, so sending it again never makes a copy.
    clientId: { type: String, default: null },
    replyToId: { type: Schema.Types.ObjectId, ref: "Message", default: null },
    mentionIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    cheerUserIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    /** WhatsApp-style reactions: one emoji per person. */
    reactions: {
      type: [{ _id: false, userId: { type: Schema.Types.ObjectId, ref: "User", required: true }, emoji: { type: String, required: true } }],
      default: [],
    },
    /** People who deleted this message for themselves only ("Delete for me"). */
    hiddenForIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, kind: 1, createdAt: -1 });
messageSchema.index({ authorId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: "string" } }, name: "one_message_per_client_id" });

export type MessageDocument = InferSchemaType<typeof messageSchema> & { _id: string };

export const Message = models.Message || model("Message", messageSchema);
