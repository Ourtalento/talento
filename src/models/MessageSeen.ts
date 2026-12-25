import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * When someone first saw a message, for its author's "Info" screen. Written
 * when they read the chat; kept for 90 days (older messages still show who
 * read them, without the time).
 */
const messageSeenSchema = new Schema({
  messageId: { type: Schema.Types.ObjectId, ref: "Message", required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  at: { type: Date, required: true },
});

messageSeenSchema.index({ messageId: 1, userId: 1 }, { unique: true });
messageSeenSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export type MessageSeenDocument = InferSchemaType<typeof messageSeenSchema> & { _id: string };

export const MessageSeen = models.MessageSeen || model("MessageSeen", messageSeenSchema);
