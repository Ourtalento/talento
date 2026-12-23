import { Schema, model, models, type InferSchemaType } from "mongoose";

export const CONVERSATION_KINDS = ["community", "pod", "dm", "support"] as const;
export type ConversationKind = (typeof CONVERSATION_KINDS)[number];

/**
 * A chat. Community chats belong to a Community and are open to its members
 * (not listed in memberIds, since a community can be large). Pods and direct
 * messages list their members. A direct message from someone outside your
 * circle starts as a request until you accept it. A support chat has one
 * member (who asked for help); customer support and admins answer it.
 */
const conversationSchema = new Schema(
  {
    kind: { type: String, enum: CONVERSATION_KINDS, required: true },
    communityId: { type: Schema.Types.ObjectId, ref: "Community", default: null },
    name: { type: String, default: "", trim: true, maxlength: 80 },
    // Pods: the pinned line, e.g. "Sunday 7pm. Bring one win and one blocker."
    checkIn: { type: String, default: "", trim: true, maxlength: 160 },
    memberIds: { type: [Schema.Types.ObjectId], ref: "User", default: [], index: true },
    // Direct messages: the two user ids, sorted and joined, so there is only one.
    // Support chats: "support:<userId>", one per member.
    dmKey: { type: String, default: undefined },
    status: { type: String, enum: ["active", "request", "declined"], default: "active" },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    lastMessageAt: { type: Date, default: null },
    lastMessagePreview: { type: String, default: "" },
    lastMessageAuthorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    archivedAt: { type: Date, default: null },
    // Support chats: the last time the support team was emailed about it, so a
    // burst of messages sends one email, not one each.
    supportEmailedAt: { type: Date, default: null },
    // Support chats: the member's latest message hasn't been answered yet.
    awaitingSupport: { type: Boolean, default: false },
  },
  { timestamps: true }
);

conversationSchema.index({ dmKey: 1 }, { unique: true, sparse: true });
conversationSchema.index({ communityId: 1 }, { unique: true, partialFilterExpression: { kind: "community" } });

export type ConversationDocument = InferSchemaType<typeof conversationSchema> & { _id: string };

export const Conversation = models.Conversation || model("Conversation", conversationSchema);
