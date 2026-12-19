import { handleAppError } from "../../../../../lib/app-http";
import { appViewer } from "../../../../../lib/chat";
import { communityMemberCounts, ensureCommunities, toAppCommunity, type CommunityLike } from "../../../../../lib/communities";
import { ok } from "../../../../../lib/http";
import { Community } from "../../../../../models/Community";

export const dynamic = "force-dynamic";

/** Every published community, the person's home community first. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    await ensureCommunities();
    const communities = await Community.find({ published: true }).sort({ position: 1, name: 1 }).lean<CommunityLike[]>();
    const counts = await communityMemberCounts(communities.map((c) => c.slug));
    const home = viewer.user.communitySlug;
    const list = communities
      .map((c) => toAppCommunity(c, { memberCount: counts.get(c.slug) ?? 0, isHome: c.slug === home }))
      .sort((a, b) => Number(b.isHome) - Number(a.isHome));
    return ok({ communities: list, homeId: home ?? null });
  } catch (error) {
    return handleAppError(error);
  }
}
