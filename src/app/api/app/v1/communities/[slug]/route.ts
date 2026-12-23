import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer, chatContext, loadPeople, summarize, weeklyCommits } from "../../../../../../lib/chat";
import { allowsCommits, communitiesOf, communityConversation, communityMemberCounts, focusSlugOf, toAppCommunity } from "../../../../../../lib/communities";
import { ok } from "../../../../../../lib/http";
import { findCommunity } from "./find";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

/** A community's details, its chat and this week's commits. */
export async function GET(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const community = await findCommunity(slug);
    const conversation = await communityConversation(community);
    const [counts, ctx, moderators] = await Promise.all([
      communityMemberCounts([community.slug]),
      chatContext(conversation, viewer),
      loadPeople(community.moderatorIds ?? []),
    ]);
    const memberCount = counts.get(community.slug) ?? 0;
    return ok({
      community: toAppCommunity(community, {
        memberCount,
        isHome: focusSlugOf(viewer.user) === community.slug,
        isMember: communitiesOf(viewer.user, viewer.member).includes(community.slug),
        conversationId: String(conversation._id),
        moderators: [...moderators.values()].map((m) => m.name),
      }),
      chat: await summarize(conversation, viewer, { community, memberCount }),
      commits: allowsCommits(community.slug) ? await weeklyCommits(conversation._id, viewer.id) : null,
      canPost: ctx.canPost,
      postBlockedReason: ctx.postBlockedReason,
      banned: !ctx.canRead,
    });
  } catch (error) {
    return handleAppError(error);
  }
}
