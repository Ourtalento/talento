import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { communitiesOf, communityConversation, focusSlugOf, isBanned, joinedBy, MAX_EXTRA_COMMUNITIES, extraSlugsOf } from "../../../../../../../lib/communities";
import { ok } from "../../../../../../../lib/http";
import { User } from "../../../../../../../models/User";
import { findCommunity } from "../find";

/**
 * Joins a community. With no focus community yet, this one becomes it;
 * otherwise it's added to the others they're in. The Open Community is
 * automatic for everyone, and the Growth Community comes with paying for the
 * Growth Circle, so neither is joined here.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const community = await findCommunity(slug);
    if (isBanned(community, viewer.id)) throw new AppApiError("You can’t join this community.", 403);
    const how = joinedBy(community.slug);
    const conversation = await communityConversation(community);
    if (how === "payment" && !viewer.member) throw new AppApiError("Join the Growth Circle to get into this community.", 402);
    if (how !== "choice") return ok({ homeId: viewer.user.communitySlug ?? null, conversationId: String(conversation._id) });
    const focus = focusSlugOf(viewer.user);
    if (!communitiesOf(viewer.user, viewer.member).includes(community.slug)) {
      if (!focus) {
        await User.updateOne({ _id: viewer.id }, { $set: { communitySlug: community.slug } });
      } else {
        if (extraSlugsOf(viewer.user).length >= MAX_EXTRA_COMMUNITIES) {
          throw new AppApiError(`You’re in ${MAX_EXTRA_COMMUNITIES + 1} communities already. Leave one to join another.`, 409);
        }
        await User.updateOne({ _id: viewer.id }, { $addToSet: { extraCommunities: community.slug } });
      }
    }
    return ok({ homeId: focus ?? community.slug, conversationId: String(conversation._id) });
  } catch (error) {
    return handleAppError(error);
  }
}
