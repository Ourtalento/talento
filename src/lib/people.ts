import { Types } from "mongoose";
import { AppApiError } from "./app-auth";
import { blockSets, startOfLagosWeek, toAppPerson, type UserLike, type Viewer } from "./chat";
import { communityMemberFilter, isCommunityModerator, OPEN_SLUG, type CommunityLike } from "./communities";
import { getProgress } from "./progress";
import { Community } from "../models/Community";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { MentorProfile } from "../models/MentorProfile";
import { User } from "../models/User";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Mongo filter matching a name or handle prefix ("@" searches handles only); null when there's nothing to match. */
function nameFilter(query: string): Record<string, unknown> | null {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 60);
  const byHandle = q.startsWith("@");
  const term = escapeRegex(byHandle ? q.slice(1).toLowerCase() : q);
  if (!term) return null;
  return byHandle
    ? { username: { $regex: `^${term}` } }
    : {
        $or: [
          { firstName: { $regex: `^${term}`, $options: "i" } },
          { lastName: { $regex: `^${term}`, $options: "i" } },
          { username: { $regex: `^${term.toLowerCase()}` } },
          ...(term.includes(" ")
            ? [{ $expr: { $regexMatch: { input: { $concat: ["$firstName", " ", "$lastName"] }, regex: `^${term}`, options: "i" } } }]
            : []),
        ],
      };
}

const PERSON_FIELDS = { firstName: 1, lastName: 1, role: 1, username: 1, profileImageUrl: 1, communitySlug: 1, city: 1 };
type PersonRow = UserLike & { city?: string | null };
const toListedPerson = (u: PersonRow) => ({ ...toAppPerson(u), city: u.city ?? "", communityId: u.communitySlug ?? null });

/** Everyone the viewer must not see: people they blocked, people who blocked them, and themself. */
async function hiddenIds(viewer: Viewer) {
  const { blockedByMe, blockedMe } = await blockSets(viewer.id);
  return [...blockedByMe, ...blockedMe, viewer.id].map((id) => new Types.ObjectId(id));
}

/** Find people by name, or by handle when the search starts with "@". */
export async function searchPeople(viewer: Viewer, query: string) {
  if (query.trim().length < 2) return [];
  const filter = nameFilter(query);
  if (!filter) return [];
  const users = await User.find({ ...filter, _id: { $nin: await hiddenIds(viewer) }, deletedAt: null, emailVerified: true })
    .select(PERSON_FIELDS)
    .limit(20)
    .lean<PersonRow[]>();
  return users.map(toListedPerson);
}

export const COMMUNITY_MEMBERS_PAGE = 30;
const MAX_MEMBERS_AT_ONCE = 300;

/**
 * The members of one community, A to Z,
 * optionally narrowed by name or "@handle". The app asks for more with a
 * bigger `limit` as people scroll.
 */
export async function listCommunityMembers(viewer: Viewer, slug: string, query = "", limit = COMMUNITY_MEMBERS_PAGE) {
  const take = Math.min(MAX_MEMBERS_AT_ONCE, Math.max(1, Math.floor(limit) || COMMUNITY_MEMBERS_PAGE));
  const community = await Community.findOne({ slug }).lean<CommunityLike>();
  if (!community || (!community.published && !viewer.team)) throw new AppApiError("Community not found.", 404);
  const filter = nameFilter(query) ?? {};
  const hidden = await hiddenIds(viewer);
  const inCommunity = await communityMemberFilter(slug);
  const users = await User.find({
    ...filter,
    ...inCommunity,
    _id: { ...((inCommunity._id as object) ?? {}), $nin: hidden },
    deletedAt: null,
    emailVerified: true,
  })
    .select(PERSON_FIELDS)
    .sort({ firstName: 1, lastName: 1, _id: 1 })
    .limit(take + 1)
    .lean<PersonRow[]>();
  return { people: users.slice(0, take).map(toListedPerson), hasMore: users.length > take };
}

/** A member's public profile, as the app's member screen shows it. */
export async function personProfile(viewer: Viewer, id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Person not found.", 404);
  const { blockedByMe, blockedMe } = await blockSets(viewer.id);
  if (blockedMe.has(id)) throw new AppApiError("Person not found.", 404);
  const user = await User.findOne({ _id: id, deletedAt: null }).lean<Record<string, unknown> & Parameters<typeof toAppPerson>[0]>();
  if (!user) throw new AppApiError("Person not found.", 404);

  const community = user.communitySlug
    ? await Community.findOne({ slug: user.communitySlug }).lean<CommunityLike>()
    : null;
  // Weekly commits live in the Open Community, which everyone is in.
  const openCommunity = await Community.findOne({ slug: OPEN_SLUG }, { _id: 1 }).lean<{ _id: unknown }>();
  const homeChat = openCommunity
    ? await Conversation.findOne({ kind: "community", communityId: openCommunity._id }, { _id: 1 }).lean<{ _id: unknown }>()
    : null;
  const [progress, cheersGiven, commit, sharedPod, mentor, dm] = await Promise.all([
    getProgress(id),
    Message.countDocuments({ cheerUserIds: user._id }),
    homeChat
      ? Message.findOne({ conversationId: homeChat._id, authorId: id, kind: "commit", deletedAt: null, createdAt: { $gte: startOfLagosWeek() } })
          .sort({ createdAt: -1 })
          .lean<{ _id: unknown; text: string; cheerUserIds?: unknown[] }>()
      : null,
    Conversation.findOne({ kind: "pod", archivedAt: null, memberIds: { $all: [user._id, new Types.ObjectId(viewer.id)] } }, { name: 1 }).lean<{
      name: string;
    }>(),
    MentorProfile.exists({ userId: id, published: true }),
    Conversation.findOne({ dmKey: [viewer.id, id].sort().join(":") }, { _id: 1 }).lean<{ _id: unknown }>(),
  ]);

  const moderatorIds = community ? (community.moderatorIds ?? []).map(String) : [];
  return {
    ...toAppPerson(user, moderatorIds),
    city: (user.city as string) ?? "",
    bio: (user.about as string) ?? "",
    community: community ? { id: community.slug, name: community.name } : null,
    pod: sharedPod?.name ?? null,
    isMentor: Boolean(mentor),
    isModerator: Boolean(community && isCommunityModerator(community, id)),
    streakDays: progress.streakDays,
    cheersGiven,
    commit: commit
      ? {
          id: String(commit._id),
          conversationId: homeChat ? String(homeChat._id) : null,
          text: commit.text,
          cheers: (commit.cheerUserIds ?? []).length,
          cheeredByMe: (commit.cheerUserIds ?? []).some((u) => String(u) === viewer.id),
        }
      : null,
    blockedByMe: blockedByMe.has(id),
    conversationId: dm ? String(dm._id) : null,
  };
}
