import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { communityConversation, isBanned } from "../../../../../../../lib/communities";
import { ok } from "../../../../../../../lib/http";
import { User } from "../../../../../../../models/User";
import { findCommunity } from "../find";

/** Makes this the person's home community. Everyone has one; joining another moves them. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const community = await findCommunity(slug);
    if (isBanned(community, viewer.id)) throw new AppApiError("You can’t join this community.", 403);
    await User.updateOne({ _id: viewer.id }, { $set: { communitySlug: community.slug } });
    const conversation = await communityConversation(community);
    return ok({ homeId: community.slug, conversationId: String(conversation._id) });
  } catch (error) {
    return handleAppError(error);
  }
}
