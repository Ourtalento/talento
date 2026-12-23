import type { Types } from "mongoose";
import { graceStart } from "./circle-grace";
import { Community } from "../models/Community";
import { Membership } from "../models/Membership";
import { Conversation } from "../models/Conversation";
import { Goal } from "../models/Goal";
import { User } from "../models/User";

const DEFAULT_RULES = [
  "Be kind. Critique work, not people.",
  "No spam or paid promotions.",
  "Help each other: answer a question, cheer someone on.",
];
const MONDAY_COMMIT = { label: "Monday Commit", text: "What’s the one thing you’ll finish this week?" };

/** Everyone is in the Open Community. */
export const OPEN_SLUG = "open";
/** Growth Circle members are in this one while their membership (plus its grace days) lasts. */
export const CIRCLE_SLUG = "growth";
/** Communities nobody picks: they're joined automatically. */
export const AUTO_SLUGS: readonly string[] = [OPEN_SLUG, CIRCLE_SLUG];
/** Weekly commits (the Monday Commit) happen only in these two. */
export const COMMIT_SLUGS: readonly string[] = [OPEN_SLUG, CIRCLE_SLUG];
export const allowsCommits = (slug: string | null | undefined) => !!slug && COMMIT_SLUGS.includes(slug);
/** Communities that were taken out. Hidden, and nobody is in them any more. */
export const RETIRED_SLUGS: readonly string[] = ["beginner-circle"];

/**
 * One community per focus area in the app's setup ("What do you want to work
 * on?"). A member joins the one for their focus, and can switch later.
 * Slugs match the app's focus ids.
 */
export const FOCUS_COMMUNITIES = [
  { slug: "career", name: "Career", initials: "CA", tagline: "Land the role, grow at work", description: "For people growing their careers: job hunts, promotions, interviews and doing great work." },
  { slug: "business", name: "Business", initials: "BU", tagline: "Start or scale a venture", description: "For founders and side hustlers: ideas, first customers, growth and the ups and downs of building." },
  { slug: "personal-brand", name: "Personal Branding", initials: "PB", tagline: "Content, visibility, voice", description: "For people building a name: what to post, finding your voice and getting seen for the right things." },
  { slug: "skill", name: "New Skills", initials: "NS", tagline: "Learn something that pays", description: "For people learning a new skill: share what you're studying, your practice and your progress." },
  { slug: "faith", name: "Faith & Purpose", initials: "FP", tagline: "Clarity on who you are", description: "For people seeking clarity and purpose: reflection, values and showing up as who you are." },
  { slug: "health", name: "Health", initials: "HE", tagline: "Habits for body and mind", description: "For people building healthy habits: movement, rest, food and a calmer mind." },
] as const;
export const FOCUS_SLUGS: readonly string[] = FOCUS_COMMUNITIES.map((c) => c.slug);

/** The communities the app needs. Created if missing; edits made by the team are kept. */
export const DEFAULT_COMMUNITIES = [
  {
    slug: OPEN_SLUG,
    name: "Open Community",
    initials: "OC",
    tagline: "Everyone’s welcome",
    kind: "topic",
    access: "open",
    description: "The front door to Ourtalento. Say hello, share what you’re working on and meet people growing like you.",
    prompt: MONDAY_COMMIT,
  },
  {
    slug: CIRCLE_SLUG,
    name: "Growth Community",
    initials: "GC",
    tagline: "Growth Circle members",
    kind: "topic",
    access: "members",
    description: "The Growth Circle members’ community: weekly commits, accountability and the people who keep you going.",
    prompt: MONDAY_COMMIT,
  },
  ...FOCUS_COMMUNITIES.map((c) => ({ ...c, kind: "topic", access: "open", prompt: null })),
  {
    slug: "spain",
    name: "Spain Community",
    initials: "ES",
    tagline: "Ourtalento in Spain",
    kind: "region",
    access: "members",
    description: "For members living, studying and working in Spain. Jobs, visas and settling in, together.",
    prompt: null,
  },
];

/** Communities the app can't work without; recreated if missing. */
const REQUIRED_SLUGS: readonly string[] = [OPEN_SLUG, CIRCLE_SLUG, ...FOCUS_SLUGS];

let tidied: Promise<void> | null = null;

/**
 * Makes sure the communities the app needs exist. The launch set (with Spain)
 * is only created on an empty database, so communities the team deleted stay
 * deleted. Once per server, also hides retired communities and puts people in
 * their focus community.
 */
export async function ensureCommunities() {
  const empty = !(await Community.exists({}));
  const wanted = DEFAULT_COMMUNITIES.map((c, position) => ({ ...c, rules: DEFAULT_RULES, position })).filter(
    (c) => empty || REQUIRED_SLUGS.includes(c.slug)
  );
  const have = new Set(
    (await Community.find({ slug: { $in: wanted.map((c) => c.slug) } }, { slug: 1 }).lean<{ slug: string }[]>()).map((c) => c.slug)
  );
  const missing = wanted.filter((c) => !have.has(c.slug));
  if (missing.length) await Community.insertMany(missing, { ordered: false }).catch(() => undefined);

  tidied ??= tidyCommunities().catch((error) => {
    tidied = null;
    throw error;
  });
  await tidied;
}

/** Hides retired communities and moves everyone into the right ones. Safe to run again. */
export async function tidyCommunities() {
  await Promise.all([
    Community.updateMany({ slug: { $in: RETIRED_SLUGS }, published: true }, { $set: { published: false } }),
    // The Monday Commit belongs to the Open and Growth communities only.
    Community.updateMany({ slug: { $nin: [...COMMIT_SLUGS] }, "prompt.label": MONDAY_COMMIT.label }, { $set: { prompt: null } }),
    // Open and Growth are automatic now, so they don't count as a pick.
    User.updateMany({ communitySlug: { $in: [...RETIRED_SLUGS, ...AUTO_SLUGS] } }, { $set: { communitySlug: null } }),
  ]);
  await backfillFocusCommunities();
}

/**
 * People who haven't got a focus community yet join the one for the focus of
 * their first goal (picked during setup).
 */
async function backfillFocusCommunities() {
  const rows = await Goal.aggregate<{ _id: Types.ObjectId; focus: string }>([
    { $match: { focus: { $in: [...FOCUS_SLUGS] } } },
    { $sort: { createdAt: 1 } },
    { $group: { _id: "$userId", focus: { $first: "$focus" } } },
    { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user", pipeline: [{ $project: { communitySlug: 1 } }] } },
    { $match: { "user.0.communitySlug": null } },
  ]);
  if (!rows.length) return;
  await User.bulkWrite(
    rows.map((r) => ({ updateOne: { filter: { _id: r._id, communitySlug: null }, update: { $set: { communitySlug: r.focus } } } }))
  );
}

/** Joins the community for this focus, unless they already picked one. */
export async function joinFocusCommunity(userId: unknown, focus: string) {
  if (!FOCUS_SLUGS.includes(focus)) return;
  await User.updateOne({ _id: userId, communitySlug: { $nin: [...FOCUS_SLUGS, "spain"] } }, { $set: { communitySlug: focus } });
}

/** The community a person picked (their focus), or null. Open and Growth are automatic, so they don't count. */
export function focusSlugOf(user: { communitySlug?: string | null }) {
  const slug = user.communitySlug ?? null;
  return slug && !AUTO_SLUGS.includes(slug) && !RETIRED_SLUGS.includes(slug) ? slug : null;
}

/** How many communities someone can join on top of their focus one. */
export const MAX_EXTRA_COMMUNITIES = 8;

type InCommunities = { communitySlug?: string | null; extraCommunities?: string[] | null };

/** The extra communities someone joined, without automatic, retired or repeated ones. */
export function extraSlugsOf(user: InCommunities) {
  const focus = focusSlugOf(user);
  return [...new Set(user.extraCommunities ?? [])].filter((s) => s !== focus && !AUTO_SLUGS.includes(s) && !RETIRED_SLUGS.includes(s));
}

/**
 * The communities someone is in: the one they picked (their focus), any more
 * they joined, the Growth Community while they have Growth Circle access
 * (`circle`), and the Open Community.
 */
export function communitiesOf(user: InCommunities, circle: boolean) {
  const focus = focusSlugOf(user);
  return [...(focus ? [focus] : []), ...extraSlugsOf(user), ...(circle ? [CIRCLE_SLUG] : []), OPEN_SLUG];
}

/** Takes someone out of a picked community, whether it was their focus or an extra one. */
export async function removeFromCommunity(filter: Record<string, unknown>, slug: string) {
  const [focus, extra] = await Promise.all([
    User.updateMany({ ...filter, communitySlug: slug }, { $set: { communitySlug: null } }),
    User.updateMany({ ...filter, extraCommunities: slug }, { $pull: { extraCommunities: slug } }),
  ]);
  return { modifiedCount: focus.modifiedCount + extra.modifiedCount };
}

/** How someone gets into a community: everyone, by paying, or by picking it. */
export function joinedBy(slug: string): "everyone" | "payment" | "choice" {
  return slug === OPEN_SLUG ? "everyone" : slug === CIRCLE_SLUG ? "payment" : "choice";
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

export async function communityMemberCounts(slugs: string[], now = new Date()) {
  const rows = await User.aggregate<{ _id: string; count: number }>([
    { $match: { $or: [{ communitySlug: { $in: slugs } }, { extraCommunities: { $in: slugs } }], deletedAt: null } },
    { $project: { slugs: { $setUnion: [[{ $ifNull: ["$communitySlug", null] }], { $ifNull: ["$extraCommunities", []] }] } } },
    { $unwind: "$slugs" },
    { $match: { slugs: { $in: slugs } } },
    { $group: { _id: "$slugs", count: { $sum: 1 } } },
  ]);
  const counts = new Map(rows.map((r) => [r._id, r.count]));
  // Everyone is in the Open Community; Growth Circle members are in the Growth Community.
  if (slugs.includes(OPEN_SLUG)) counts.set(OPEN_SLUG, await User.countDocuments({ deletedAt: null, emailVerified: true }));
  if (slugs.includes(CIRCLE_SLUG)) counts.set(CIRCLE_SLUG, (await circleMemberIds(now)).length);
  return counts;
}

/** People with Growth Circle membership (grace days included). Team and older plans aren't counted. */
export async function circleMemberIds(now = new Date()) {
  const rows = await Membership.find({ accessEndsAt: { $gt: graceStart(now) } }, { userId: 1 }).lean<{ userId: Types.ObjectId }[]>();
  return rows.map((r) => r.userId);
}

/** A User filter for the people in a community. */
export async function communityMemberFilter(slug: string): Promise<Record<string, unknown>> {
  if (slug === OPEN_SLUG) return {};
  if (slug === CIRCLE_SLUG) return { _id: { $in: await circleMemberIds() } };
  return { $or: [{ communitySlug: slug }, { extraCommunities: slug }] };
}

export function isBanned(community: CommunityLike, userId: unknown) {
  return (community.bannedIds ?? []).some((id) => String(id) === String(userId));
}

export function isCommunityModerator(community: CommunityLike, userId: unknown) {
  return (community.moderatorIds ?? []).some((id) => String(id) === String(userId));
}

export function toAppCommunity(
  community: CommunityLike,
  extra: { memberCount: number; isHome: boolean; isMember: boolean; conversationId?: string | null; moderators?: string[] }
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
    /** The community this person picked (their focus). */
    isHome: extra.isHome,
    /** Whether they're in it: Open for everyone, Growth for Growth Circle members, and the one they picked. */
    isMember: extra.isMember,
    /** "everyone": automatic. "payment": comes with the Growth Circle. "choice": picked, and can be switched. */
    joinedBy: joinedBy(community.slug),
    conversationId: extra.conversationId ?? null,
    moderators: extra.moderators ?? [],
  };
}

export type AppCommunity = ReturnType<typeof toAppCommunity>;
