import { AppApiError } from "../../../../../../lib/app-auth";
import { ensureCommunities, type CommunityLike } from "../../../../../../lib/communities";
import { Community } from "../../../../../../models/Community";

export async function findCommunity(slug: string, { includeHidden = false } = {}) {
  await ensureCommunities();
  const community = await Community.findOne({ slug: slug.toLowerCase(), ...(includeHidden ? {} : { published: true }) }).lean<CommunityLike>();
  if (!community) throw new AppApiError("Community not found.", 404);
  return community;
}
