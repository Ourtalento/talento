import { handleAppError } from "../../../../../lib/app-http";
import { appViewer, chatContext, loadPeople, summarize, weeklyCommits, type ConversationLike } from "../../../../../lib/chat";
import { communityConversation, communityMemberCounts, type CommunityLike } from "../../../../../lib/communities";
import { ok } from "../../../../../lib/http";
import { Community } from "../../../../../models/Community";
import { Conversation } from "../../../../../models/Conversation";

export const dynamic = "force-dynamic";

/** Everything on the Community tab: home community, pods, direct messages and requests. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);

    let home = null;
    const slug = viewer.user.communitySlug;
    const community = slug ? await Community.findOne({ slug, published: true }).lean<CommunityLike>() : null;
    if (community) {
      const conversation = await communityConversation(community);
      const counts = await communityMemberCounts([community.slug]);
      home = {
        ...(await summarize(conversation, viewer, { community, memberCount: counts.get(community.slug) ?? 0 })),
        commits: await weeklyCommits(conversation._id, viewer.id),
        canPost: (await chatContext(conversation, viewer)).canPost,
      };
    }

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
      pods,
      dms,
      requests,
      unread: [home, ...pods, ...dms].reduce((sum, c) => sum + (c?.unread ?? 0), 0),
    });
  } catch (error) {
    return handleAppError(error);
  }
}
