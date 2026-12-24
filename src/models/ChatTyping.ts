import { Schema, model, models } from "mongoose";

/**
 * Who is typing in a chat right now. Each row lives a few seconds: the app
 * pings again while the person keeps typing, and MongoDB drops old rows.
 */
const chatTypingSchema = new Schema({
  conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  expiresAt: { type: Date, required: true },
});

chatTypingSchema.index({ conversationId: 1, userId: 1 }, { unique: true });
chatTypingSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 });

export const ChatTyping = models.ChatTyping || model("ChatTyping", chatTypingSchema);
