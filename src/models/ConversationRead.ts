import { Schema, model, models, type InferSchemaType } from "mongoose";

/** How far one person has read a chat, and how they want to hear about it. */
const conversationReadSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
    lastReadAt: { type: Date, default: null },
    // null = the default for this kind of chat (all for pods and DMs, mentions for communities).
    notify: { type: String, enum: ["all", "mentions", "off", null], default: null },
    mutedUntil: { type: Date, default: null },
    // Pinned to the top of their Direct Messages list.
    pinnedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

conversationReadSchema.index({ userId: 1, conversationId: 1 }, { unique: true });

export type ConversationReadDocument = InferSchemaType<typeof conversationReadSchema> & { _id: string };

export const ConversationRead = models.ConversationRead || model("ConversationRead", conversationReadSchema);
