import { handleAppError } from "../../../../../lib/app-http";
import { appViewer } from "../../../../../lib/chat";
import { communitiesOf, communityMemberCounts, ensureCommunities, focusSlugOf, toAppCommunity, type CommunityLike } from "../../../../../lib/communities";
import { ok } from "../../../../../lib/http";
import { Community } from "../../../../../models/Community";

export const dynamic = "force-dynamic";

/**
 * Every published community: the ones the person is in first (their focus,
 * the Growth Community if they're in the Growth Circle, the Open Community),
 * then the others they can switch to.
 */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    await ensureCommunities();
    const communities = await Community.find({ published: true }).sort({ position: 1, name: 1 }).lean<CommunityLike[]>();
    const counts = await communityMemberCounts(communities.map((c) => c.slug));
    const home = focusSlugOf(viewer.user);
    const mine = communitiesOf(viewer.user, viewer.member);
    const rank = (slug: string) => (mine.includes(slug) ? mine.indexOf(slug) : mine.length);
    const list = communities
      .map((c) => toAppCommunity(c, { memberCount: counts.get(c.slug) ?? 0, isHome: c.slug === home, isMember: mine.includes(c.slug) }))
      .sort((a, b) => rank(a.id) - rank(b.id));
    return ok({ communities: list, homeId: home, memberOf: mine });
  } catch (error) {
    return handleAppError(error);
  }
}
