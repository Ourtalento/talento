import { circleRouteError, isObjectId, requireCircleMember } from "../../../../../../lib/circle-feed";
import { fail, ok } from "../../../../../../lib/http";
import { CirclePost } from "../../../../../../models/CirclePost";

/** Cheer a post, or take the cheer back. Idempotent per member. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireCircleMember();
    const { id } = await params;
    if (!isObjectId(id)) return fail("Post not found.", 404);

    const body = await request.json().catch(() => ({}));
    const liked = body.liked !== false;
    const post = await CirclePost.findOneAndUpdate(
      { _id: id, deletedAt: null },
      liked ? { $addToSet: { likeUserIds: user._id } } : { $pull: { likeUserIds: user._id } },
      { new: true }
    );
    if (!post) return fail("Post not found.", 404);
    return ok({ liked, likeCount: post.likeUserIds.length });
  } catch (error) {
    return circleRouteError(error);
  }
}
