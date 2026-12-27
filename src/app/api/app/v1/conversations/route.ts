import { handleAppError } from "../../../../../lib/app-http";
import { appViewer, blockSets, chatContext, communityFaces, loadPeople, loadPresence, summarize, weeklyCommits, type ConversationLike } from "../../../../../lib/chat";
import {
  allowsCommits,
  CIRCLE_SLUG,
  communitiesOf,
  communityConversation,
  communityMemberCounts,
  communityMemberFilter,
  ensureCommunities,
  type CommunityLike,
} from "../../../../../lib/communities";
import { ok } from "../../../../../lib/http";
import { Community } from "../../../../../models/Community";
import { Conversation } from "../../../../../models/Conversation";

export const dynamic = "force-dynamic";

/** Everything on the Community tab: their communities, pods, direct messages and requests. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);

    // Every community they're in: their focus, the Growth Community (Growth Circle members) and the Open Community.
    await ensureCommunities();
    // The Growth Community always comes first for the people in it.
    const slugs = communitiesOf(viewer.user, viewer.member).sort((a, b) => Number(b === CIRCLE_SLUG) - Number(a === CIRCLE_SLUG));
    const found = await Community.find({ slug: { $in: slugs }, published: true }).lean<CommunityLike[]>();
    const ordered = slugs.map((slug) => found.find((c) => c.slug === slug)).filter((c): c is CommunityLike => Boolean(c));
    const counts = await communityMemberCounts(ordered.map((c) => c.slug));

    const mine = await Conversation.find({ memberIds: viewer.id, archivedAt: null, kind: { $in: ["pod", "dm"] } })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(100)
      .lean<ConversationLike[]>();
    // Friends: people they share a pod or an accepted direct message with, minus anyone blocked either way.
    const { blockedByMe, blockedMe } = await blockSets(viewer.id);
    const friendChats = mine.filter((c) => c.kind === "pod" || (c.status ?? "active") === "active");
    const friendIds = [...new Set(friendChats.flatMap((c) => (c.memberIds ?? []).map(String)))].filter(
      (id) => id !== viewer.id && !blockedByMe.has(id) && !blockedMe.has(id)
    );

    const communities = await Promise.all(
      ordered.map(async (community) => {
        const conversation = await communityConversation(community);
        return {
          ...(await summarize(conversation, viewer, { community, memberCount: counts.get(community.slug) ?? 0 })),
          communityId: community.slug,
          commits: allowsCommits(community.slug) ? await weeklyCommits(conversation._id, viewer.id) : null,
          canPost: (await chatContext(conversation, viewer)).canPost,
          faces: await communityFaces(conversation._id, await communityMemberFilter(community.slug), viewer.id, friendIds),
          lastAuthorId: conversation.lastMessageAuthorId ? String(conversation.lastMessageAuthorId) : null,
        };
      })
    );
    // Who sent each community's last message, for "Ada: see you Monday" on its card.
    const authors = await loadPeople(communities.map((c) => c.lastAuthorId).filter(Boolean));
    for (const c of communities) {
      const author = c.lastAuthorId ? authors.get(c.lastAuthorId) : null;
      Object.assign(c, { lastAuthor: author ? author.firstName || author.name : null });
    }
    // Older app versions show one community card: the first one.
    const home = communities[0] ?? null;

    const dmMemberIds = mine.filter((c) => c.kind === "dm").flatMap((c) => c.memberIds);
    const [people, presence] = await Promise.all([loadPeople(dmMemberIds), loadPresence(dmMemberIds)]);
    const summaries = await Promise.all(mine.map((c) => summarize(c, viewer, { people, presence })));

    const pods = summaries.filter((c) => c.kind === "pod");
    const dms = summaries.filter((c) => c.kind === "dm" && (c.status === "active" || c.requestedByMe) && c.lastMessage);
    const requests = summaries.filter((c) => c.kind === "dm" && c.status === "request" && !c.requestedByMe && c.lastMessage);

    return ok({
      home,
      communities,
      pods,
      dms,
      requests,
      unread: [...communities, ...pods, ...dms].reduce((sum, c) => sum + (c?.unread ?? 0), 0),
    });
  } catch (error) {
    return handleAppError(error);
  }
}
