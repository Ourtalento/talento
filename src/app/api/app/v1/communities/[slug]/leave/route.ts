import { AppApiError } from "../../../../../../../lib/app-auth";
import { extraSlugsOf, focusSlugOf, joinedBy } from "../../../../../../../lib/communities";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { User } from "../../../../../../../models/User";

/**
 * Leaves a community they picked. Leaving their focus community makes the
 * next one they joined their focus. They stay in the Open Community (and the
 * Growth Community while they're in the Growth Circle): those can't be left.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    if (joinedBy(slug.toLowerCase()) !== "choice") throw new AppApiError("This community comes with your account, so it can’t be left.", 400);
    const target = slug.toLowerCase();
    if (focusSlugOf(viewer.user) === target) {
      const [next] = extraSlugsOf(viewer.user);
      await User.updateOne(
        { _id: viewer.id },
        next ? { $set: { communitySlug: next }, $pull: { extraCommunities: next } } : { $set: { communitySlug: null } }
      );
      return ok({ homeId: next ?? null });
    }
    await User.updateOne({ _id: viewer.id }, { $pull: { extraCommunities: target } });
    return ok({ homeId: focusSlugOf(viewer.user) });
  } catch (error) {
    return handleAppError(error);
  }
}
