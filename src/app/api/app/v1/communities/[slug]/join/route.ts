import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { communityConversation, isBanned, joinedBy } from "../../../../../../../lib/communities";
import { ok } from "../../../../../../../lib/http";
import { User } from "../../../../../../../models/User";
import { findCommunity } from "../find";

/**
 * Switches the community the person picked (their focus). The Open Community
 * is automatic for everyone, and the Growth Community comes with paying for
 * the Growth Circle, so neither can be joined here.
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
    await User.updateOne({ _id: viewer.id }, { $set: { communitySlug: community.slug } });
    return ok({ homeId: community.slug, conversationId: String(conversation._id) });
  } catch (error) {
    return handleAppError(error);
  }
}
