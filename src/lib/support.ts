import { Types } from "mongoose";
import { sendPushToMany } from "./app-push";
import { sendSupportMessageEmail } from "./mailer";
import { Conversation } from "../models/Conversation";
import { ConversationRead } from "../models/ConversationRead";
import { Message } from "../models/Message";
import { User } from "../models/User";

/** Support chats are answered by customer support and admins. */
export function isSupportAgent(user: { role: string; coachActive?: boolean | null } | null | undefined) {
  if (!user) return false;
  return user.role === "admin" || (user.role === "support" && user.coachActive !== false);
}

const supportKey = (userId: string) => `support:${userId}`;
/** Within this long of the last email, a new message doesn't email the team again. */
const EMAIL_GAP_MS = 15 * 60_000;

/** The member's one support chat, created the first time they open it. */
export async function supportChatFor(userId: Types.ObjectId | string) {
  const id = String(userId);
  return Conversation.findOneAndUpdate(
    { dmKey: supportKey(id) },
    { $setOnInsert: { kind: "support", dmKey: supportKey(id), memberIds: [new Types.ObjectId(id)], name: "Ourtalento Support", status: "active" } },
    { upsert: true, new: true }
  );
}

/** Everyone who answers support: customer support staff, or admins if there are none. */
export async function supportAgents() {
  const support = await User.find({ role: "support", coachActive: { $ne: false }, deletedAt: null }, { email: 1, firstName: 1 }).lean<
    { _id: Types.ObjectId; email: string; firstName: string }[]
  >();
  if (support.length) return support;
  return User.find({ role: "admin", deletedAt: null }, { email: 1, firstName: 1 }).lean<{ _id: Types.ObjectId; email: string; firstName: string }[]>();
}

type SupportConversation = { _id: unknown; memberIds?: unknown[] | null; supportEmailedAt?: Date | null };
type Author = { _id: unknown; firstName: string; lastName: string; email?: string | null; role: string };

/**
 * After a message in a support chat. From the member: push every agent, and
 * email them (at most once every 15 minutes per chat). From an agent: push
 * the member, and mark the chat answered.
 */
export async function notifySupportMessage(conversation: SupportConversation, author: Author, preview: string) {
  const memberId = String((conversation.memberIds ?? [])[0] ?? "");
  const fromMember = String(author._id) === memberId;
  const name = `${author.firstName} ${author.lastName}`.trim();

  if (!fromMember) {
    await Conversation.updateOne({ _id: conversation._id }, { $set: { awaitingSupport: false } });
    await sendPushToMany([{ userId: memberId, push: { title: "Ourtalento Support", body: preview.slice(0, 120), data: { url: "/support" } } }]);
    return;
  }

  const now = new Date();
  await Conversation.updateOne({ _id: conversation._id }, { $set: { awaitingSupport: true } });
  const agents = await supportAgents();
  await sendPushToMany(
    agents.map((a) => ({
      userId: String(a._id),
      push: { title: `Support: ${name}`, body: preview.slice(0, 120), data: { url: `/chat/${String(conversation._id)}` } },
    }))
  );

  // One email per burst of messages.
  const claimed = await Conversation.updateOne(
    {
      _id: conversation._id,
      $or: [{ supportEmailedAt: null }, { supportEmailedAt: { $lte: new Date(now.getTime() - EMAIL_GAP_MS) } }],
    },
    { $set: { supportEmailedAt: now } }
  );
  if (claimed.modifiedCount !== 1) return;
  await Promise.all(
    agents.map((a) =>
      sendSupportMessageEmail({
        to: a.email,
        agentName: a.firstName,
        memberName: name,
        memberEmail: author.email ?? "",
        preview,
        conversationId: String(conversation._id),
      }).catch((error) => console.error("Support email failed", error))
    )
  );
}

export type SupportChatRow = {
  id: string;
  member: { id: string; name: string; email: string; imageUrl: string };
  lastMessage: { preview: string; at: Date | null; fromMember: boolean } | null;
  awaiting: boolean;
  unread: number;
};

/**
 * The support inbox: chats waiting for an answer first, then the most recent.
 * `waiting` shows only chats whose last message is from the member.
 */
export async function listSupportChats(agentId: string, { waiting = false, q = "" } = {}) {
  const filter: Record<string, unknown> = { kind: "support", lastMessageAt: { $ne: null } };
  if (waiting) filter.awaitingSupport = true;
  const query = q.trim();
  if (query) {
    const re = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const people = await User.find({ $or: [{ firstName: re }, { lastName: re }, { email: re }, { username: re }] }, { _id: 1 })
      .limit(200)
      .lean<{ _id: Types.ObjectId }[]>();
    filter.memberIds = { $in: people.map((p) => p._id) };
  }
  const chats = await Conversation.find(filter)
    .sort({ awaitingSupport: -1, lastMessageAt: -1 })
    .limit(200)
    .lean<{ _id: Types.ObjectId; memberIds: Types.ObjectId[]; lastMessageAt: Date | null; lastMessagePreview?: string; lastMessageAuthorId?: Types.ObjectId | null; awaitingSupport?: boolean }[]>();
  const memberIds = chats.map((c) => c.memberIds[0]);
  const [members, reads] = await Promise.all([
    User.find({ _id: { $in: memberIds } }, { firstName: 1, lastName: 1, email: 1, profileImageUrl: 1 }).lean<
      { _id: Types.ObjectId; firstName: string; lastName: string; email: string; profileImageUrl?: string }[]
    >(),
    ConversationRead.find({ userId: agentId, conversationId: { $in: chats.map((c) => c._id) } }).lean<{ conversationId: Types.ObjectId; lastReadAt?: Date | null }[]>(),
  ]);
  const byId = new Map(members.map((m) => [String(m._id), m]));
  const readAt = new Map(reads.map((r) => [String(r.conversationId), r.lastReadAt ?? null]));
  const unread = await Promise.all(
    chats.map((c) =>
      Message.countDocuments({
        conversationId: c._id,
        authorId: c.memberIds[0],
        ...(readAt.get(String(c._id)) ? { createdAt: { $gt: readAt.get(String(c._id)) } } : {}),
      })
    )
  );
  return chats.map((c, i): SupportChatRow => {
    const m = byId.get(String(c.memberIds[0]));
    return {
      id: String(c._id),
      member: {
        id: String(c.memberIds[0]),
        name: m ? `${m.firstName} ${m.lastName}`.trim() : "Former member",
        email: m?.email ?? "",
        imageUrl: m?.profileImageUrl ?? "",
      },
      lastMessage: c.lastMessageAt
        ? { preview: c.lastMessagePreview ?? "", at: c.lastMessageAt, fromMember: String(c.lastMessageAuthorId) === String(c.memberIds[0]) }
        : null,
      awaiting: Boolean(c.awaitingSupport),
      unread: unread[i],
    };
  });
}

/** How many support chats are waiting for an answer: the badge in the portal and the app. */
export function waitingSupportCount() {
  return Conversation.countDocuments({ kind: "support", awaitingSupport: true });
}
