import type { Types } from "mongoose";
import { Community } from "../models/Community";
import { Conversation } from "../models/Conversation";
import { User } from "../models/User";

const DEFAULT_RULES = [
  "Be kind. Critique work, not people.",
  "No spam or paid promotions.",
  "Post your Monday Commit and cheer two people.",
];
const MONDAY_COMMIT = { label: "Monday Commit", text: "What’s the one thing you’ll finish this week?" };

/** The communities the app launched with. Slugs match the app's setup screen. */
export const DEFAULT_COMMUNITIES = [
  {
    slug: "open",
    name: "Open Community",
    initials: "OC",
    tagline: "Everyone’s welcome",
    kind: "topic",
    access: "open",
    description: "The front door to Ourtalento. Say hello, share what you’re working on and meet people growing like you.",
    prompt: MONDAY_COMMIT,
  },
  {
    slug: "beginner-circle",
    name: "Beginner Circle",
    initials: "BC",
    tagline: "Just getting started",
    kind: "topic",
    access: "open",
    description: "For people taking their first steps. Ask anything, set small goals and build the habit of showing up.",
    prompt: MONDAY_COMMIT,
  },
  {
    slug: "growth",
    name: "Growth Community",
    initials: "GC",
    tagline: "Growth Circle members",
    kind: "topic",
    access: "members",
    description: "The Growth Circle members’ community: weekly commits, accountability and the people who keep you going.",
    prompt: MONDAY_COMMIT,
  },
  {
    slug: "spain",
    name: "Spain Community",
    initials: "ES",
    tagline: "Ourtalento in Spain",
    kind: "region",
    access: "members",
    description: "For members living, studying and working in Spain. Jobs, visas and settling in, together.",
    prompt: MONDAY_COMMIT,
  },
] as const;

/** Creates the launch communities the first time anyone asks for them. */
export async function ensureCommunities() {
  if (await Community.exists({})) return;
  await Community.insertMany(
    DEFAULT_COMMUNITIES.map((c, position) => ({ ...c, rules: DEFAULT_RULES, position })),
    { ordered: false }
  ).catch(() => undefined);
}

export type CommunityLike = {
  _id: Types.ObjectId | string;
  slug: string;
  name: string;
  initials: string;
  tagline?: string | null;
  kind?: string | null;
  access?: string | null;
  description?: string | null;
  rules?: string[] | null;
  prompt?: { label?: string | null; text?: string | null } | null;
  moderatorIds?: unknown[] | null;
  bannedIds?: unknown[] | null;
  published?: boolean | null;
};

/** The one chat that belongs to a community, created on first use. */
export async function communityConversation(community: CommunityLike) {
  return Conversation.findOneAndUpdate(
    { kind: "community", communityId: community._id },
    { $setOnInsert: { kind: "community", communityId: community._id, name: community.name } },
    { upsert: true, new: true }
  );
}

export async function communityMemberCounts(slugs: string[]) {
  const rows = await User.aggregate<{ _id: string; count: number }>([
    { $match: { communitySlug: { $in: slugs }, deletedAt: null } },
    { $group: { _id: "$communitySlug", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.count]));
}

export function isBanned(community: CommunityLike, userId: unknown) {
  return (community.bannedIds ?? []).some((id) => String(id) === String(userId));
}

export function isCommunityModerator(community: CommunityLike, userId: unknown) {
  return (community.moderatorIds ?? []).some((id) => String(id) === String(userId));
}

export function toAppCommunity(
  community: CommunityLike,
  extra: { memberCount: number; isHome: boolean; conversationId?: string | null; moderators?: string[] }
) {
  return {
    id: community.slug,
    name: community.name,
    initials: community.initials,
    tagline: community.tagline ?? "",
    kind: (community.kind === "campus" || community.kind === "region" ? community.kind : "topic") as "campus" | "topic" | "region",
    /** "open": anyone signed in can post. "members": paying members and the team. */
    access: (community.access === "open" ? "open" : "members") as "open" | "members",
    description: community.description ?? "",
    rules: community.rules ?? [],
    prompt: community.prompt?.label ? { label: community.prompt.label, text: community.prompt.text ?? "" } : null,
    memberCount: extra.memberCount,
    isHome: extra.isHome,
    conversationId: extra.conversationId ?? null,
    moderators: extra.moderators ?? [],
  };
}

export type AppCommunity = ReturnType<typeof toAppCommunity>;
