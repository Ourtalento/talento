import { handleAppError } from "../../../../../lib/app-http";
import { appViewer, chatContext, loadPeople, summarize, weeklyCommits, type ConversationLike } from "../../../../../lib/chat";
import { allowsCommits, communitiesOf, communityConversation, communityMemberCounts, ensureCommunities, type CommunityLike } from "../../../../../lib/communities";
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
    const slugs = communitiesOf(viewer.user, viewer.member);
    const found = await Community.find({ slug: { $in: slugs }, published: true }).lean<CommunityLike[]>();
    const ordered = slugs.map((slug) => found.find((c) => c.slug === slug)).filter((c): c is CommunityLike => Boolean(c));
    const counts = await communityMemberCounts(ordered.map((c) => c.slug));
    const communities = await Promise.all(
      ordered.map(async (community) => {
        const conversation = await communityConversation(community);
        return {
          ...(await summarize(conversation, viewer, { community, memberCount: counts.get(community.slug) ?? 0 })),
          communityId: community.slug,
          commits: allowsCommits(community.slug) ? await weeklyCommits(conversation._id, viewer.id) : null,
          canPost: (await chatContext(conversation, viewer)).canPost,
        };
      })
    );
    // Older app versions show one community card: the first one.
    const home = communities[0] ?? null;

    const mine = await Conversation.find({ memberIds: viewer.id, archivedAt: null, kind: { $in: ["pod", "dm"] } })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(100)
      .lean<ConversationLike[]>();
    const people = await loadPeople(mine.filter((c) => c.kind === "dm").flatMap((c) => c.memberIds));
    const summaries = await Promise.all(mine.map((c) => summarize(c, viewer, { people })));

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
