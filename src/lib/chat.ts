import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "./app-auth";
import { sendPushToMany, sendPushToUser } from "./app-push";
import { isSupportAgent, notifySupportMessage } from "./support";
import { getCircleAccess, isCircleModerator } from "./circle";
import { allowsCommits, communitiesOf, communityMemberFilter, isBanned, isCommunityModerator, type CommunityLike } from "./communities";
import { lagosDay, mondayOf } from "./lagos-time";
import { isOnline, ONLINE_WINDOW_MS } from "./account-security";
import { chatChannel, publish, userChannel } from "./realtime";
import { afterResponse } from "./background";
import { Block } from "../models/Block";
import { ChatTyping } from "../models/ChatTyping";
import { Community } from "../models/Community";
import { Conversation, type ConversationKind } from "../models/Conversation";
import { ConversationRead } from "../models/ConversationRead";
import { MessageSeen } from "../models/MessageSeen";
import { Message, MESSAGE_KINDS, type MessageKind } from "../models/Message";
import { MentorBooking } from "../models/MentorBooking";
import { StickerPack } from "../models/StickerPack";
import { absoluteStickerUrl } from "./stickers";
import { UserSticker } from "../models/UserSticker";
import { User } from "../models/User";

export const MESSAGE_PAGE_SIZE = 50;
/** Longest voice note: 5 minutes. */
export const MAX_VOICE_MS = 5 * 60_000;
export const MAX_VIDEO_MS = 3 * 60_000 + 5_000;
const MAX_MESSAGES_PER_MINUTE = 20;
/** Most people one message can ping (a whole community). */
const COMMUNITY_PUSH_LIMIT = 20_000;
/** Messages someone can send before their request is accepted. */
const MAX_REQUEST_MESSAGES = 3;
const MENTION_RE = /@([a-z0-9_.]{3,30})/gi;
export const CHAT_PHOTO_FOLDER = "ourtalento/chat";

export type UserLike = {
  _id: Types.ObjectId | string;
  role: "student" | "admin" | "coach" | "mentor" | "manager" | "support";
  firstName: string;
  lastName: string;
  username?: string | null;
  profileImageUrl?: string | null;
  communitySlug?: string | null;
  extraCommunities?: string[] | null;
  messagePrivacy?: string | null;
  coachActive?: boolean | null;
  isLeadCoach?: boolean | null;
  deletedAt?: Date | null;
  suspendedAt?: Date | null;
};

export type Viewer = {
  user: UserLike & Record<string, unknown>;
  id: string;
  /** Admins and active coaches: they moderate, and can always message. */
  team: boolean;
  /** Paying members and the team can post; everyone else can look around. */
  member: boolean;
};

export async function getViewer(user: Viewer["user"]): Promise<Viewer> {
  const team = isCircleModerator(user);
  const access = team ? null : await getCircleAccess(user as Parameters<typeof getCircleAccess>[0]);
  return { user, id: String(user._id), team, member: team || Boolean(access?.hasAccess) };
}

// ---------------------------------------------------------------- people

export function toAppPerson(user: UserLike | null | undefined, moderatorIds: string[] = []) {
  if (!user || user.deletedAt) {
    return { id: user ? String(user._id) : "", name: "Former member", firstName: "Former", handle: "", imageUrl: "", role: null, suspended: false };
  }
  const id = String(user._id);
  const role =
    user.role === "admin"
      ? ("team" as const)
      : user.role === "coach" || user.role === "mentor"
        ? ("mentor" as const)
        : user.role === "manager"
          ? ("cm" as const)
          : moderatorIds.includes(id)
            ? ("mod" as const)
            : null;
  return {
    id,
    name: `${user.firstName} ${user.lastName}`.trim(),
    firstName: user.firstName,
    handle: user.username ? `@${user.username}` : "",
    imageUrl: user.profileImageUrl ?? "",
    role,
    /** Suspended for now: messages still reach them, and they see them when it's lifted. */
    suspended: Boolean(user.suspendedAt),
  };
}

export type AppPerson = ReturnType<typeof toAppPerson>;

const PERSON_FIELDS = { firstName: 1, lastName: 1, role: 1, username: 1, profileImageUrl: 1, deletedAt: 1, suspendedAt: 1, communitySlug: 1, extraCommunities: 1 };

/**
 * For a community card: friends who are in it (people they share a direct
 * message or pod with), or, if none, the people who posted there lately.
 */
export async function communityFaces(
  conversationId: unknown,
  memberFilter: Record<string, unknown>,
  viewerId: string,
  friendIds: string[],
  limit = 5
) {
  // $and, because the member filter can carry its own _id list (the Growth Community).
  const filter = { $and: [{ _id: { $in: friendIds.filter((id) => Types.ObjectId.isValid(id)) } }, { deletedAt: null }, memberFilter] };
  if (friendIds.length) {
    const [friends, friendCount] = await Promise.all([
      User.find(filter, PERSON_FIELDS).sort({ updatedAt: -1 }).limit(limit).lean<UserLike[]>(),
      User.countDocuments(filter),
    ]);
    if (friendCount > 0) return { kind: "friends" as const, count: friendCount, people: friends.map((u) => toAppPerson(u)) };
  }
  const recent = await Message.aggregate<{ _id: Types.ObjectId }>([
    { $match: { conversationId, deletedAt: null, authorId: { $ne: new Types.ObjectId(viewerId) } } },
    { $sort: { createdAt: -1 } },
    { $limit: 200 },
    { $group: { _id: "$authorId", at: { $max: "$createdAt" } } },
    { $sort: { at: -1 } },
    { $limit: limit },
  ]);
  const people = await loadPeople(recent.map((r) => r._id));
  const ordered = recent.map((r) => people.get(String(r._id))).filter((p): p is NonNullable<typeof p> => Boolean(p));
  return { kind: "active" as const, count: ordered.length, people: ordered };
}

export type Presence = { online: boolean; lastSeenAt: string | null };

/**
 * Online now, or when they last used the app, WhatsApp-style, for direct
 * messages. Deleted and suspended people show neither.
 */
export async function loadPresence(ids: unknown[], now = Date.now()) {
  const unique = [...new Set(ids.map(String))].filter((id) => Types.ObjectId.isValid(id));
  const users = await User.find({ _id: { $in: unique } }, { lastSeenAt: 1, deletedAt: 1, suspendedAt: 1 }).lean<
    { _id: Types.ObjectId; lastSeenAt?: Date | null; deletedAt?: Date | null; suspendedAt?: Date | null }[]
  >();
  return new Map<string, Presence>(
    users.map((u) => [
      String(u._id),
      u.deletedAt || u.suspendedAt
        ? { online: false, lastSeenAt: null }
        : { online: isOnline(u.lastSeenAt, now), lastSeenAt: u.lastSeenAt ? u.lastSeenAt.toISOString() : null },
    ])
  );
}

export async function loadPeople(ids: unknown[], moderatorIds: string[] = []) {
  const unique = [...new Set(ids.map(String))].filter((id) => Types.ObjectId.isValid(id));
  const users = await User.find({ _id: { $in: unique } }, PERSON_FIELDS).lean<UserLike[]>();
  return new Map(users.map((u) => [String(u._id), toAppPerson(u, moderatorIds)]));
}

// ---------------------------------------------------------------- blocks

export async function blockSets(userId: string) {
  const rows = await Block.find({ $or: [{ blockerId: userId }, { blockedId: userId }] }).lean<
    { blockerId: Types.ObjectId; blockedId: Types.ObjectId }[]
  >();
  const blockedByMe = new Set<string>();
  const blockedMe = new Set<string>();
  for (const row of rows) {
    if (String(row.blockerId) === userId) blockedByMe.add(String(row.blockedId));
    else blockedMe.add(String(row.blockerId));
  }
  return { blockedByMe, blockedMe };
}

async function eitherBlocked(a: string, b: string) {
  return Boolean(
    await Block.exists({
      $or: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    })
  );
}

// ---------------------------------------------------------------- conversations

export type ConversationLike = {
  _id: Types.ObjectId | string;
  kind: ConversationKind;
  communityId?: unknown;
  name?: string | null;
  checkIn?: string | null;
  memberIds?: unknown[] | null;
  status?: "active" | "request" | "declined" | null;
  requestedBy?: unknown;
  lastMessageAt?: Date | null;
  lastMessagePreview?: string | null;
  lastMessageAuthorId?: unknown;
  createdBy?: unknown;
  archivedAt?: Date | null;
};

export type ChatContext = {
  conversation: ConversationLike & { save?: () => Promise<unknown> };
  community: CommunityLike | null;
  canRead: boolean;
  canPost: boolean;
  /** Why posting is closed, for the app to show in place of the composer. */
  postBlockedReason: string;
  moderator: boolean;
  /** Direct messages: the other person. */
  otherId: string | null;
};

const isMemberOf = (conversation: ConversationLike, userId: string) =>
  (conversation.memberIds ?? []).some((id) => String(id) === userId);

export async function chatContext(conversation: ConversationLike, viewer: Viewer): Promise<ChatContext> {
  const community =
    conversation.kind === "community" ? await Community.findById(conversation.communityId).lean<CommunityLike>() : null;
  const moderator = viewer.team || Boolean(community && isCommunityModerator(community, viewer.id));
  const ctx: ChatContext = { conversation, community, canRead: false, canPost: false, postBlockedReason: "", moderator, otherId: null };

  if (conversation.archivedAt && !viewer.team) return ctx;

  if (conversation.kind === "community") {
    if (!community || (!community.published && !viewer.team)) return ctx;
    const banned = !viewer.team && isBanned(community, viewer.id);
    ctx.canRead = !banned;
    if (banned) ctx.postBlockedReason = "You can’t post in this community.";
    else if (!viewer.member && community.access !== "open") ctx.postBlockedReason = "Join the Growth Circle to post in this community.";
    else if (!moderator && !communitiesOf(viewer.user, viewer.member).includes(community.slug)) ctx.postBlockedReason = "Join this community to post here.";
    else ctx.canPost = true;
    return ctx;
  }

  const inside = isMemberOf(conversation, viewer.id);
  if (conversation.kind === "support") {
    // The member who asked, and the support team.
    ctx.canRead = inside || isSupportAgent(viewer.user);
    ctx.canPost = ctx.canRead;
    return ctx;
  }
  if (conversation.kind === "pod") {
    ctx.canRead = inside || viewer.team;
    ctx.canPost = inside || viewer.team;
    if (!ctx.canPost) ctx.postBlockedReason = "Only pod members can post here.";
    return ctx;
  }

  // Direct message.
  if (!inside) return ctx;
  ctx.canRead = true;
  const otherId = (conversation.memberIds ?? []).map(String).find((id) => id !== viewer.id) ?? null;
  ctx.otherId = otherId;
  const other = otherId ? await User.findById(otherId, { role: 1, deletedAt: 1, coachActive: 1 }).lean<UserLike>() : null;

  if (!other || other.deletedAt) ctx.postBlockedReason = "This account no longer exists.";
  else if (await eitherBlocked(viewer.id, otherId!)) ctx.postBlockedReason = "You can’t message this person.";
  else if (conversation.status !== "active" && String(conversation.requestedBy) !== viewer.id) {
    ctx.postBlockedReason = "Accept the request to reply.";
  } else if (
    conversation.status !== "active" &&
    (await Message.countDocuments({ conversationId: conversation._id, authorId: viewer.id })) >= MAX_REQUEST_MESSAGES
  ) {
    // Declined requests look pending to the sender, so they can't tell.
    ctx.postBlockedReason = "Wait for them to accept your request.";
  } else ctx.canPost = true;
  return ctx;
}

/** Loads a chat the viewer can read, or fails with 404 (never revealing that a private chat exists). */
export async function requireChat(id: string, viewer: Viewer) {
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Chat not found.", 404);
  const conversation = await Conversation.findById(id);
  if (!conversation) throw new AppApiError("Chat not found.", 404);
  const ctx = await chatContext(conversation, viewer);
  if (!ctx.canRead) throw new AppApiError("Chat not found.", 404);
  return ctx;
}

/** Can the viewer see this chat's channel? Used to scope realtime tokens. */
export async function readableConversationIds(viewer: Viewer) {
  const slugs = communitiesOf(viewer.user, viewer.member);
  const communities = await Community.find({ slug: { $in: slugs }, published: true }, { _id: 1 }).lean<{ _id: unknown }[]>();
  const chats = communities.length
    ? await Conversation.find({ kind: "community", communityId: { $in: communities.map((c) => c._id) } }, { _id: 1 }).lean<{ _id: unknown }[]>()
    : [];
  const mine = await Conversation.find({ memberIds: viewer.id, archivedAt: null }, { _id: 1 }).sort({ lastMessageAt: -1 }).limit(150).lean<{ _id: unknown }[]>();
  // Customer support follows the support chats live.
  const support = isSupportAgent(viewer.user)
    ? await Conversation.find({ kind: "support" }, { _id: 1 }).sort({ lastMessageAt: -1 }).limit(100).lean<{ _id: unknown }[]>()
    : [];
  return [...chats, ...mine, ...support].map((c) => String(c._id));
}

// ---------------------------------------------------------------- messages

type MessageLike = {
  _id: Types.ObjectId | string;
  conversationId: unknown;
  authorId: unknown;
  kind: MessageKind;
  text?: string | null;
  photo?: { url?: string | null; width?: number | null; height?: number | null } | null;
  audio?: { url?: string | null; durationMs?: number | null } | null;
  resource?: { title?: string | null; meta?: string | null; href?: string | null; imageUrl?: string | null } | null;
  video?: { url?: string | null; thumbnailUrl?: string | null; width?: number | null; height?: number | null; durationMs?: number | null } | null;
  sticker?: { url?: string | null; packId?: unknown } | null;
  clientId?: string | null;
  replyToId?: unknown;
  cheerUserIds?: unknown[] | null;
  reactions?: { userId: unknown; emoji: string }[] | null;
  createdAt?: Date | null;
  editedAt?: Date | null;
  deletedAt?: Date | null;
};

export function previewOf(message: Pick<MessageLike, "kind" | "text" | "resource" | "deletedAt">) {
  if (message.deletedAt) return "Message removed";
  if (message.kind === "photo") return "Sent a photo";
  if (message.kind === "voice") return "Sent a voice note";
  if (message.kind === "video") return message.text || "Sent a video";
  if (message.kind === "sticker") return "Sent a sticker";
  if (message.kind === "resource") return message.text || `Shared ${message.resource?.title ?? "a resource"}`;
  return (message.text ?? "").slice(0, 140);
}

/** What a reply shows of the message it answers. */
export type ReplyPreview = { id: string; authorName: string; kind: MessageKind; text: string };
export type ReplyMap = Map<string, ReplyPreview>;

/** Loads the messages that these messages reply to, as short previews. */
export async function loadReplies(messages: Pick<MessageLike, "replyToId">[]): Promise<ReplyMap> {
  const ids = [...new Set(messages.map((m) => (m.replyToId ? String(m.replyToId) : "")).filter(Boolean))];
  const map: ReplyMap = new Map();
  if (!ids.length) return map;
  const rows = await Message.find({ _id: { $in: ids } }).lean<MessageLike[]>();
  const authors = await User.find({ _id: { $in: rows.map((r) => r.authorId) } }, { firstName: 1, lastName: 1 }).lean<
    { _id: unknown; firstName?: string; lastName?: string }[]
  >();
  const names = new Map(authors.map((a) => [String(a._id), `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim() || "Member"]));
  for (const r of rows) {
    map.set(String(r._id), {
      id: String(r._id),
      authorName: names.get(String(r.authorId)) ?? "Member",
      kind: r.kind,
      text: previewOf(r).slice(0, 120),
    });
  }
  return map;
}

/** The reactions someone can put on a message, in the order the app shows them. */
export const REACTIONS = ["❤️", "😂", "😮", "😢", "😡", "👍"] as const;

/** Reactions grouped by emoji, most used first, with whether the viewer picked it. */
export function summarizeReactions(reactions: MessageLike["reactions"], viewerId: string) {
  const groups = new Map<string, { emoji: string; count: number; mine: boolean }>();
  for (const r of reactions ?? []) {
    const g = groups.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    g.count += 1;
    if (String(r.userId) === viewerId) g.mine = true;
    groups.set(r.emoji, g);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

export function toAppMessage(message: MessageLike, people: Map<string, AppPerson>, viewerId: string, replies?: ReplyMap) {
  const cheers = (message.cheerUserIds ?? []).map(String);
  const deleted = Boolean(message.deletedAt);
  return {
    id: String(message._id),
    conversationId: String(message.conversationId),
    kind: message.kind,
    text: deleted ? "" : (message.text ?? ""),
    photo: !deleted && message.photo?.url ? { url: message.photo.url, width: message.photo.width ?? 0, height: message.photo.height ?? 0 } : null,
    resource:
      !deleted && message.resource?.title
        ? { title: message.resource.title, meta: message.resource.meta ?? "", href: message.resource.href ?? "", imageUrl: message.resource.imageUrl ?? "" }
        : null,
    video:
      !deleted && message.video?.url
        ? {
            url: message.video.url,
            thumbnailUrl: message.video.thumbnailUrl ?? "",
            width: message.video.width ?? 0,
            height: message.video.height ?? 0,
            durationMs: message.video.durationMs ?? 0,
          }
        : null,
    sticker: !deleted && message.sticker?.url ? { url: message.sticker.url, packId: message.sticker.packId ? String(message.sticker.packId) : null } : null,
    clientId: message.clientId ?? null,
    audio: !deleted && message.audio?.url ? { url: message.audio.url, durationMs: message.audio.durationMs ?? 0 } : null,
    replyToId: message.replyToId ? String(message.replyToId) : null,
    replyTo: message.replyToId ? (replies?.get(String(message.replyToId)) ?? null) : null,
    author: people.get(String(message.authorId)) ?? toAppPerson(null),
    mine: String(message.authorId) === viewerId,
    cheers: cheers.length,
    cheeredByMe: cheers.includes(viewerId),
    reactions: deleted ? [] : summarizeReactions(message.reactions, viewerId),
    createdAt: message.createdAt ?? null,
    editedAt: message.editedAt ?? null,
    deleted,
  };
}

export type AppMessage = ReturnType<typeof toAppMessage>;

/** How many people in a group chat used the app in the last few minutes. */
export async function onlineCount(ctx: ChatContext, now = new Date()) {
  const since = new Date(now.getTime() - ONLINE_WINDOW_MS);
  const recent = { deletedAt: null, lastSeenAt: { $gte: since } };
  if (ctx.community) return User.countDocuments({ $and: [recent, await communityMemberFilter(ctx.community.slug)] });
  return User.countDocuments({ ...recent, _id: { $in: ctx.conversation.memberIds ?? [] } });
}

/** How long one "I'm typing" lasts unless the app sends another. */
export const TYPING_MS = 6_000;

/** Records that the viewer is typing and tells open apps straight away. */
export async function markTyping(ctx: ChatContext, viewer: Viewer, now = new Date()) {
  await ChatTyping.updateOne(
    { conversationId: ctx.conversation._id, userId: viewer.id },
    { $set: { expiresAt: new Date(now.getTime() + TYPING_MS) } },
    { upsert: true }
  );
  const person = (await loadPeople([viewer.id], moderatorIdsOf(ctx))).get(viewer.id);
  if (person) await publish(chatChannel(ctx.conversation._id), "typing", { person, ms: TYPING_MS });
}

/** People typing in this chat now, for apps without live updates. Leaves out the viewer and people they blocked. */
export async function typingPeople(conversationId: unknown, viewerId: string, blocked: Set<string>, now = new Date()) {
  const rows = await ChatTyping.find({ conversationId, expiresAt: { $gt: now } }, { userId: 1 }).lean<{ userId: unknown }[]>();
  const ids = rows.map((r) => String(r.userId)).filter((id) => id !== viewerId && !blocked.has(id));
  if (!ids.length) return [];
  return [...(await loadPeople(ids)).values()];
}

/** A page of messages, oldest first, without those from people the viewer blocked. */
export async function loadMessages(ctx: ChatContext, viewer: Viewer, before: Date | null) {
  const { blockedByMe } = await blockSets(viewer.id);
  const rows = await Message.find({
    conversationId: ctx.conversation._id,
    ...(before ? { createdAt: { $lt: before } } : {}),
    ...(blockedByMe.size ? { authorId: { $nin: [...blockedByMe] } } : {}),
    // "Delete for me" hides it from this person only.
    hiddenForIds: { $ne: new Types.ObjectId(viewer.id) },
  })
    .sort({ createdAt: -1 })
    .limit(MESSAGE_PAGE_SIZE + 1)
    .lean<MessageLike[]>();
  const page = rows.slice(0, MESSAGE_PAGE_SIZE);
  const people = await loadPeople(page.map((m) => m.authorId), moderatorIdsOf(ctx));
  const replies = await loadReplies(page);
  return {
    messages: page.reverse().map((m) => toAppMessage(m, people, viewer.id, replies)),
    typing: before ? [] : await typingPeople(ctx.conversation._id, viewer.id, blockedByMe),
    nextBefore: rows.length > MESSAGE_PAGE_SIZE ? page[0].createdAt!.toISOString() : null,
  };
}

const moderatorIdsOf = (ctx: ChatContext) => (ctx.community?.moderatorIds ?? []).map(String);

type SendInput = Record<string, unknown>;

function parseMessage(ctx: ChatContext, input: SendInput) {
  const kind = String(input.kind ?? "text") as MessageKind;
  if (!MESSAGE_KINDS.includes(kind)) throw new AppApiError("Unknown message type.");
  const text = String(input.text ?? "").trim();
  if (text.length > 2000) throw new AppApiError("Keep messages under 2,000 characters.");
  const fields: Record<string, unknown> = { kind, text };

  if (kind === "text" || kind === "commit") {
    if (!text) throw new AppApiError("Write something first.");
    if (kind === "commit" && !allowsCommits(ctx.community?.slug)) {
      throw new AppApiError("Weekly commits go in the Open Community or the Growth Community.");
    }
  }
  if (kind === "photo") {
    const photo = (input.photo ?? {}) as Record<string, unknown>;
    const publicId = String(photo.publicId ?? "");
    const url = String(photo.url ?? "");
    if (!publicId.startsWith(`${CHAT_PHOTO_FOLDER}/${String(ctx.conversation._id)}/`) || publicId.includes("..")) {
      throw new AppApiError("Upload the photo first.");
    }
    if (!url.startsWith("https://res.cloudinary.com/")) throw new AppApiError("Upload the photo first.");
    fields.photo = { url, publicId, width: Number(photo.width) || 0, height: Number(photo.height) || 0 };
  }
  if (kind === "voice") {
    const audio = (input.audio ?? {}) as Record<string, unknown>;
    const publicId = String(audio.publicId ?? "");
    const url = String(audio.url ?? "");
    const durationMs = Math.round(Number(audio.durationMs) || 0);
    if (!publicId.startsWith(`${CHAT_PHOTO_FOLDER}/${String(ctx.conversation._id)}/`) || publicId.includes("..")) {
      throw new AppApiError("Upload the voice note first.");
    }
    if (!url.startsWith("https://res.cloudinary.com/")) throw new AppApiError("Upload the voice note first.");
    if (durationMs < 500 || durationMs > MAX_VOICE_MS) throw new AppApiError("Voice notes can be up to 5 minutes.");
    fields.audio = { url, publicId, durationMs };
  }
  if (kind === "resource") {
    const resource = (input.resource ?? {}) as Record<string, unknown>;
    const title = String(resource.title ?? "").trim().slice(0, 120);
    const href = String(resource.href ?? "").trim();
    const imageUrl = String(resource.imageUrl ?? "").trim();
    if (!title) throw new AppApiError("Choose something to share.");
    if (href && !href.startsWith("/")) throw new AppApiError("That link can’t be shared.");
    fields.resource = {
      title,
      meta: String(resource.meta ?? "").trim().slice(0, 80),
      href,
      imageUrl: /^https:\/\/\S+$/.test(imageUrl) ? imageUrl.slice(0, 500) : "",
    };
  }
  if (kind === "video") {
    const video = (input.video ?? {}) as Record<string, unknown>;
    const publicId = String(video.publicId ?? "");
    const url = String(video.url ?? "");
    const durationMs = Math.round(Number(video.durationMs) || 0);
    if (!publicId.startsWith(`${CHAT_PHOTO_FOLDER}/${String(ctx.conversation._id)}/`) || publicId.includes("..")) {
      throw new AppApiError("Upload the video first.");
    }
    if (!url.startsWith("https://res.cloudinary.com/") || !url.includes("/video/upload/")) throw new AppApiError("Upload the video first.");
    if (durationMs > MAX_VIDEO_MS) throw new AppApiError("Videos can be up to 3 minutes.");
    fields.video = {
      url,
      publicId,
      // Cloudinary makes a poster frame from any video: same path, .jpg.
      thumbnailUrl: url.replace(/\.[a-z0-9]+$/i, ".jpg"),
      width: Number(video.width) || 0,
      height: Number(video.height) || 0,
      durationMs,
    };
  }
  if (typeof input.clientId === "string" && /^[\w-]{6,64}$/.test(input.clientId)) fields.clientId = input.clientId;
  if (input.replyToId && Types.ObjectId.isValid(String(input.replyToId))) fields.replyToId = String(input.replyToId);
  return fields as { kind: MessageKind; text: string } & Record<string, unknown>;
}

/** A sticker from a published pack, or one of the person's own saved stickers. */
async function resolveSticker(viewerId: string, input: unknown) {
  const id = String((input as { id?: unknown } | null)?.id ?? "");
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Choose a sticker.");
  const pack = await StickerPack.findOne({ published: true, "stickers._id": id }, { "stickers.$": 1 }).lean<{ _id: Types.ObjectId; stickers: { url: string }[] }>();
  if (pack?.stickers[0]) return { url: absoluteStickerUrl(pack.stickers[0].url), packId: pack._id };
  const own = await UserSticker.findOne({ _id: id, userId: viewerId }).lean<{ url: string }>();
  if (own) return { url: own.url, packId: null };
  throw new AppApiError("That sticker isn’t available.");
}

const EVERYONE_RE = /(^|[^a-z0-9_.@])@all\b/i;

/**
 * "@all" mentions everyone in the chat. Anyone can use it in a pod; in a
 * community only moderators and the team can, so nobody can ping thousands
 * of people by accident.
 */
export function mentionsEveryone(text: string, ctx: Pick<ChatContext, "conversation" | "moderator">) {
  if (!EVERYONE_RE.test(text)) return false;
  if (ctx.conversation.kind === "pod") return true;
  return ctx.conversation.kind === "community" && ctx.moderator;
}

async function mentionedUsers(text: string, ctx: ChatContext) {
  const handles = [...new Set([...text.matchAll(MENTION_RE)].map((m) => m[1].toLowerCase()))].slice(0, 10);
  if (!handles.length) return [];
  const users = await User.find({ username: { $in: handles }, deletedAt: null }, { _id: 1 }).lean<{ _id: Types.ObjectId }[]>();
  // In pods and direct messages, only people in the chat can be mentioned.
  return users
    .map((u) => String(u._id))
    .filter((id) => ctx.conversation.kind === "community" || isMemberOf(ctx.conversation, id));
}

/** The most messages marked seen in one go (a long-unread community). */
const SEEN_BATCH = 300;
const SEEN_LOOKBACK_MS = 7 * 86_400_000;

export async function markRead(conversationId: unknown, userId: unknown, at = new Date()) {
  const before = await ConversationRead.findOneAndUpdate({ userId, conversationId }, { $max: { lastReadAt: at } }, { upsert: true }).lean<{
    lastReadAt?: Date | null;
  }>();
  const since = before?.lastReadAt && before.lastReadAt.getTime() > at.getTime() - SEEN_LOOKBACK_MS ? before.lastReadAt : new Date(at.getTime() - SEEN_LOOKBACK_MS);
  if (since.getTime() >= at.getTime()) return;
  // Note when they first saw each new message, for its author's "Info".
  const fresh = await Message.find(
    { conversationId, authorId: { $ne: userId }, createdAt: { $gt: since, $lte: at }, deletedAt: null },
    { _id: 1 }
  )
    .sort({ createdAt: -1 })
    .limit(SEEN_BATCH)
    .lean<{ _id: Types.ObjectId }[]>();
  if (!fresh.length) return;
  await MessageSeen.bulkWrite(
    fresh.map((m) => ({ updateOne: { filter: { messageId: m._id, userId }, update: { $setOnInsert: { at } }, upsert: true } })),
    { ordered: false }
  ).catch((error) => console.error("Saving seen messages failed", error));
}

/**
 * The author's "Info" for one of their messages: when it was sent, and who
 * has seen it and when. In a DM or pod, also who hasn't yet.
 */
export async function messageInfo(message: MessageLike & { _id: Types.ObjectId }, ctx: ChatContext, viewer: Viewer) {
  if (String(message.authorId) !== viewer.id) throw new AppApiError("You can see the info for your own messages.", 403);
  const [seen, reads] = await Promise.all([
    MessageSeen.find({ messageId: message._id }, { userId: 1, at: 1 }).lean<{ userId: Types.ObjectId; at: Date }[]>(),
    ConversationRead.find({ conversationId: message.conversationId, lastReadAt: { $gte: message.createdAt ?? new Date(0) } }, { userId: 1 }).lean<
      { userId: Types.ObjectId }[]
    >(),
  ]);
  const at = new Map(seen.map((s) => [String(s.userId), s.at]));
  // Read before seen times were kept: they've seen it, time unknown.
  for (const r of reads) if (!at.has(String(r.userId))) at.set(String(r.userId), null as unknown as Date);
  at.delete(viewer.id);
  const members = ctx.conversation.kind === "community" ? [] : (ctx.conversation.memberIds ?? []).map(String).filter((id) => id !== viewer.id);
  const waiting = members.filter((id) => !at.has(id));
  const people = await loadPeople([...at.keys(), ...waiting], moderatorIdsOf(ctx));
  const seenBy = [...at.entries()]
    .filter(([id]) => people.has(id))
    .map(([id, when]) => ({ person: people.get(id)!, at: when ? when.toISOString() : null }))
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
  return {
    sentAt: (message.createdAt ?? new Date()).toISOString(),
    seenBy,
    notSeenBy: waiting.filter((id) => people.has(id)).map((id) => people.get(id)!),
  };
}

export async function sendMessage(ctx: ChatContext, viewer: Viewer, input: SendInput) {
  if (!ctx.canPost) throw new AppApiError(ctx.postBlockedReason || "You can’t post here.", 403);
  const fields = parseMessage(ctx, input);

  // The checks don't depend on each other, so they run at the same time.
  const [existing, sticker, recent, replyExists, mentionIds] = await Promise.all([
    fields.clientId ? Message.findOne({ authorId: viewer.id, clientId: fields.clientId }).lean<MessageLike>() : null,
    fields.kind === "sticker" ? resolveSticker(viewer.id, input.sticker) : undefined,
    Message.countDocuments({ authorId: viewer.id, createdAt: { $gte: new Date(Date.now() - 60_000) } }),
    // A reply only points at a message in the same chat.
    fields.replyToId ? Message.exists({ _id: fields.replyToId, conversationId: ctx.conversation._id }) : null,
    mentionedUsers(fields.text, ctx),
  ]);

  // Sent again after a dropped connection: hand back the one already saved.
  if (existing) {
    const [people, replies] = await Promise.all([loadPeople([viewer.id], moderatorIdsOf(ctx)), loadReplies([existing])]);
    return toAppMessage(existing, people, viewer.id, replies);
  }
  if (fields.kind === "sticker") fields.sticker = sticker;
  if (!viewer.team && recent >= MAX_MESSAGES_PER_MINUTE) throw new AppApiError("You’re sending messages very fast. Take a breath and try again.", 429);
  if (fields.replyToId && !replyExists) delete fields.replyToId;

  const message = await Message.create({ ...fields, conversationId: ctx.conversation._id, authorId: viewer.id, mentionIds });
  const saved = message.toObject();
  const preview = previewOf(message);

  const [, , , people, replies] = await Promise.all([
    Conversation.updateOne(
      { _id: ctx.conversation._id },
      { $set: { lastMessageAt: message.createdAt, lastMessagePreview: preview, lastMessageAuthorId: viewer.id } }
    ),
    markRead(ctx.conversation._id, viewer.id, message.createdAt),
    // Sent, so no longer typing.
    ChatTyping.deleteOne({ conversationId: ctx.conversation._id, userId: viewer.id }),
    loadPeople([viewer.id], moderatorIdsOf(ctx)),
    loadReplies([saved]),
  ]);
  const view = toAppMessage(saved, people, viewer.id, replies);

  // The sender gets "sent" now; everyone else hears about it straight after.
  await afterResponse("deliver message", async () => {
    const others = ctx.conversation.kind === "community" ? [] : (ctx.conversation.memberIds ?? []).map(String).filter((id) => id !== viewer.id);
    await Promise.all([
      publish(chatChannel(ctx.conversation._id), "message", { ...view, mine: false }),
      ...others.map((id) => publish(userChannel(id), "inbox", { conversationId: String(ctx.conversation._id) })),
    ]);
    if (ctx.conversation.kind === "support") {
      await notifySupportMessage(ctx.conversation, { ...viewer.user, email: String(viewer.user.email ?? "") }, preview);
    } else {
      await notifyMessage(ctx, viewer, saved, mentionIds, mentionsEveryone(fields.text as string, ctx));
    }
  });
  return view;
}

/** Who hears about a new message by push, respecting mutes, blocks and each chat's notify setting. */
async function notifyMessage(ctx: ChatContext, viewer: Viewer, message: MessageLike, mentionIds: string[], everyone = false) {
  const conversation = ctx.conversation;
  const authorName = `${viewer.user.firstName} ${viewer.user.lastName}`.trim();
  const url = `/chat/${String(conversation._id)}`;
  const mentioned = new Set(mentionIds.filter((id) => id !== viewer.id));

  let candidates: string[];
  if (conversation.kind === "community" && ctx.community) {
    // Like WhatsApp: everyone in the community hears about every message,
    // unless they muted it or chose mentions only.
    const members = await User.find({ ...(await communityMemberFilter(ctx.community.slug)), deletedAt: null }, { _id: 1 })
      .limit(COMMUNITY_PUSH_LIMIT)
      .lean<{ _id: Types.ObjectId }[]>();
    candidates = [...new Set([...members.map((m) => String(m._id)), ...mentioned])];
  } else {
    candidates = (conversation.memberIds ?? []).map(String);
  }
  candidates = candidates.filter((id) => id !== viewer.id).slice(0, COMMUNITY_PUSH_LIMIT);
  if (!candidates.length) return;

  // A request only pings once, when it is first sent; a declined one never does.
  if (conversation.kind === "dm" && conversation.status === "declined") return;
  if (conversation.kind === "dm" && conversation.status === "request") {
    const sent = await Message.countDocuments({ conversationId: conversation._id });
    if (sent > 1) return;
  }

  const [reads, blockers] = await Promise.all([
    ConversationRead.find({ conversationId: conversation._id, userId: { $in: candidates } }).lean<
      { userId: Types.ObjectId; notify?: string | null; mutedUntil?: Date | null }[]
    >(),
    Block.find({ blockerId: { $in: candidates }, blockedId: viewer.id }, { blockerId: 1 }).lean<{ blockerId: Types.ObjectId }[]>(),
  ]);
  const readBy = new Map(reads.map((r) => [String(r.userId), r]));
  const blocked = new Set(blockers.map((b) => String(b.blockerId)));
  const now = Date.now();

  const recipients = candidates.filter((id) => {
    if (blocked.has(id)) return false;
    const read = readBy.get(id);
    if (read?.mutedUntil && read.mutedUntil.getTime() > now) return false;
    const notify = read?.notify ?? "all";
    if (notify === "off") return false;
    return notify === "all" || everyone || mentioned.has(id);
  });

  const title =
    conversation.kind === "dm"
      ? conversation.status === "request"
        ? `${authorName} wants to message you`
        : authorName
      : `${viewer.user.firstName} in ${conversation.kind === "community" ? (ctx.community?.name ?? "your community") : conversation.name}`;
  const body = previewOf(message).slice(0, 120);
  const data = { url: conversation.kind === "dm" && conversation.status === "request" ? "/message-requests" : url };
  if (everyone) {
    // One bulk send: an @all can reach a whole community, so it isn't saved to each inbox.
    const where = conversation.kind === "community" ? (ctx.community?.name ?? "your community") : conversation.name;
    await sendPushToMany(recipients.map((id) => ({ userId: id, push: { title: `${viewer.user.firstName} mentioned everyone in ${where}`, body, data } })));
    return;
  }
  // Mentions and new message requests are kept in the inbox; ordinary chat
  // messages aren't (the chat keeps its own unread counts), so they go out in bulk.
  const keep = (id: string) => (mentioned.has(id) && conversation.kind !== "dm") || (conversation.kind === "dm" && conversation.status === "request");
  await Promise.all([
    ...recipients.filter(keep).map((id) =>
      sendPushToUser(id, { title: conversation.kind !== "dm" ? `${viewer.user.firstName} mentioned you` : title, body, data }, { category: "community", save: true })
    ),
    sendPushToMany(recipients.filter((id) => !keep(id)).map((id) => ({ userId: id, push: { title, body, data } }))),
  ]);
}

// ---------------------------------------------------------------- lists

export async function unreadCount(conversationId: unknown, viewerId: string, lastReadAt: Date | null | undefined) {
  return Message.countDocuments(
    {
      conversationId,
      authorId: { $ne: viewerId },
      deletedAt: null,
      createdAt: { $gt: lastReadAt ?? new Date(0) },
    },
    { limit: 99 }
  );
}

/** Start of this week (Monday, Lagos time), for weekly commits. */
export function startOfLagosWeek(now = new Date()) {
  return new Date(`${mondayOf(lagosDay(now))}T00:00:00+01:00`);
}

export async function weeklyCommits(conversationId: unknown, viewerId: string, now = new Date()) {
  const commits = await Message.find({ conversationId, kind: "commit", deletedAt: null, createdAt: { $gte: startOfLagosWeek(now) } })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean<MessageLike[]>();
  const { blockedByMe } = await blockSets(viewerId);
  const authorIds = [...new Set(commits.map((c) => String(c.authorId)))];
  const others = authorIds.filter((id) => id !== viewerId && !blockedByMe.has(id));
  const latest = commits.filter((c) => !blockedByMe.has(String(c.authorId))).slice(0, 5);
  const people = await loadPeople([...others.slice(0, 3), ...latest.map((c) => c.authorId)]);
  return {
    count: authorIds.length,
    posted: authorIds.includes(viewerId),
    recent: others.slice(0, 3).map((id) => people.get(id)!).filter(Boolean),
    /** The newest commits this week, for Home. */
    latest: latest.map((c) => toAppMessage(c, people, viewerId)),
  };
}

export type ConversationSummary = Awaited<ReturnType<typeof summarize>>;

/** One row in the chat lists: title, last message and unread count. */
export async function summarize(
  conversation: ConversationLike,
  viewer: Viewer,
  extra: { community?: CommunityLike | null; memberCount?: number; people?: Map<string, AppPerson>; presence?: Map<string, Presence> } = {}
) {
  const read = await ConversationRead.findOne({ userId: viewer.id, conversationId: conversation._id }).lean<{
    lastReadAt?: Date | null;
    notify?: string | null;
    mutedUntil?: Date | null;
    pinnedAt?: Date | null;
  }>();
  const memberIds = (conversation.memberIds ?? []).map(String);
  // Support chats: the support team sees the member; the member sees "Ourtalento Support".
  const supportMember = conversation.kind === "support" && memberIds[0] !== viewer.id ? memberIds[0] : null;
  const otherId = conversation.kind === "dm" ? (memberIds.find((id) => id !== viewer.id) ?? null) : supportMember;
  const people = extra.people ?? (otherId ? await loadPeople([otherId]) : new Map<string, AppPerson>());
  const other = otherId ? (people.get(otherId) ?? toAppPerson(null)) : null;
  const dmOtherId = conversation.kind === "dm" ? otherId : null;
  const presence = dmOtherId
    ? ((extra.presence ?? (await loadPresence([dmOtherId]))).get(dmOtherId) ?? { online: false, lastSeenAt: null })
    : null;
  const community = extra.community ?? null;
  const requestedByMe = conversation.kind === "dm" && String(conversation.requestedBy) === viewer.id;

  const title =
    community?.name ??
    (conversation.kind === "pod"
      ? conversation.name || "Pod"
      : conversation.kind === "support" && !supportMember
        ? "Ourtalento Support"
        : (other?.name ?? "Chat"));
  const memberCount = extra.memberCount ?? memberIds.length;
  const subtitle =
    conversation.kind === "community"
      ? `${memberCount} ${memberCount === 1 ? "member" : "members"}`
      : conversation.kind === "pod"
        ? [`${memberCount} members`, conversation.checkIn].filter(Boolean).join(" · ")
        : conversation.kind === "support"
          ? supportMember
            ? "Support chat"
            : "We usually reply within a few hours"
          : (other?.handle ?? "");

  return {
    id: String(conversation._id),
    kind: conversation.kind,
    title,
    subtitle,
    initials: community?.initials ?? "",
    communityId: community?.slug ?? null,
    other,
    /** Direct messages only: the other person's online status or last seen. */
    presence,
    // Senders never learn that a request was declined: it just stays pending for them.
    status: conversation.status === "declined" && requestedByMe ? "request" : (conversation.status ?? "active"),
    requestedByMe,
    pinned:
      conversation.kind === "community"
        ? community?.prompt?.label
          ? { label: community.prompt.label, text: community.prompt.text ?? "" }
          : null
        : conversation.kind === "pod" && conversation.checkIn
          ? { label: "Check-in", text: conversation.checkIn }
          : null,
    lastMessage: conversation.lastMessageAt
      ? {
          preview: conversation.lastMessagePreview ?? "",
          at: conversation.lastMessageAt,
          mine: String(conversation.lastMessageAuthorId) === viewer.id,
        }
      : null,
    unread: await unreadCount(conversation._id, viewer.id, read?.lastReadAt),
    notify: (read?.notify ?? "all") as "all" | "mentions" | "off",
    mutedUntil: read?.mutedUntil && read.mutedUntil.getTime() > Date.now() ? read.mutedUntil : null,
    pinnedByMe: Boolean(read?.pinnedAt),
  };
}

// ---------------------------------------------------------------- direct messages

const dmKeyOf = (a: string, b: string) => [a, b].sort().join(":");

type InPicked = { _id: unknown; communitySlug?: string | null; extraCommunities?: string[] | null };

async function shareCircle(a: InPicked, b: InPicked) {
  const picked = (p: InPicked) => [p.communitySlug, ...(p.extraCommunities ?? [])].filter(Boolean);
  const theirs = new Set(picked(b));
  if (picked(a).some((slug) => theirs.has(slug))) return true;
  if (await Conversation.exists({ kind: "pod", archivedAt: null, memberIds: { $all: [a._id, b._id] } })) return true;
  return Boolean(
    await MentorBooking.exists({
      $or: [
        { userId: a._id, mentorId: b._id },
        { userId: b._id, mentorId: a._id },
      ],
    })
  );
}

/**
 * Opens the direct message between the viewer and someone else, creating it
 * if needed. People outside your community, pod or mentor calls land in
 * message requests unless they let everyone message them.
 *
 * Everyone shares the Open Community, so anyone can message anyone. Free
 * members' chats always start as a request the other person accepts first,
 * and so do members' chats with people they share nothing else with (unless
 * that person lets everyone message them). Everyone can message the team.
 */
export async function openDirectMessage(viewer: Viewer, targetId: string) {
  if (!Types.ObjectId.isValid(targetId) || targetId === viewer.id) throw new AppApiError("Person not found.", 404);
  const target = await User.findOne({ _id: targetId, deletedAt: null }).lean<UserLike>();
  if (!target) throw new AppApiError("Person not found.", 404);

  const dmKey = dmKeyOf(viewer.id, targetId);
  const existing = await Conversation.findOne({ dmKey });
  if (existing) return existing;

  if (await eitherBlocked(viewer.id, targetId)) throw new AppApiError("You can’t message this person.", 403);
  const targetIsTeam = isCircleModerator(target);
  // Everyone is in the Open Community together, so anyone can start a chat;
  // people who share nothing else land in the other person's message requests.
  const shared = targetIsTeam || viewer.team ? true : await shareCircle(viewer.user, target);

  let status: "active" | "request" = "active";
  if (!viewer.team && !targetIsTeam) {
    const privacy = target.messagePrivacy ?? "community";
    if (privacy === "nobody") throw new AppApiError(`${target.firstName} isn’t taking messages right now.`, 403);
    if (!viewer.member || (privacy === "community" && !shared)) status = "request";
  }

  try {
    return await Conversation.create({
      kind: "dm",
      memberIds: [viewer.id, targetId],
      dmKey,
      status,
      requestedBy: status === "request" ? viewer.id : null,
      createdBy: viewer.id,
    });
  } catch {
    // Both people opened the chat at the same moment.
    const raced = await Conversation.findOne({ dmKey });
    if (raced) return raced;
    throw new AppApiError("Couldn’t open the chat. Try again.", 409);
  }
}

// ---------------------------------------------------------------- routes

/** The signed-in app user, as a chat viewer. */
export async function appViewer(request: Request) {
  const user = await requireAppUser(request);
  return getViewer(user.toObject());
}
