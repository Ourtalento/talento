import { Schema, model, models, type InferSchemaType } from "mongoose";

export const MESSAGE_KINDS = ["text", "commit", "photo", "resource", "voice"] as const;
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
    resource: {
      title: { type: String, default: "" },
      meta: { type: String, default: "" },
      href: { type: String, default: "" },
    },
    replyToId: { type: Schema.Types.ObjectId, ref: "Message", default: null },
    mentionIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    cheerUserIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, kind: 1, createdAt: -1 });

export type MessageDocument = InferSchemaType<typeof messageSchema> & { _id: string };

export const Message = models.Message || model("Message", messageSchema);
