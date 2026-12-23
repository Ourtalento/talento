import { AppApiError } from "../../../../../../../lib/app-auth";
import { joinedBy } from "../../../../../../../lib/communities";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { User } from "../../../../../../../models/User";

/**
 * Leaves the community they picked. They stay in the Open Community (and the
 * Growth Community while they're in the Growth Circle): those can't be left.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    if (joinedBy(slug.toLowerCase()) !== "choice") throw new AppApiError("This community comes with your account, so it can’t be left.", 400);
    await User.updateOne({ _id: viewer.id, communitySlug: slug.toLowerCase() }, { $set: { communitySlug: null } });
    return ok({ homeId: null });
  } catch (error) {
    return handleAppError(error);
  }
}
