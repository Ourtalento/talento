import { circleRouteError, isObjectId, requireCircleMember } from "../../../../../lib/circle-feed";
import { fail, ok } from "../../../../../lib/http";
import { CircleComment } from "../../../../../models/CircleComment";
import { CirclePost } from "../../../../../models/CirclePost";

/** Authors remove their own comments; coaches can remove any. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user, moderator } = await requireCircleMember();
    const { id } = await params;
    if (!isObjectId(id)) return fail("Comment not found.", 404);

    const comment = await CircleComment.findById(id);
    if (!comment) return fail("Comment not found.", 404);
    if (!moderator && String(comment.authorId) !== String(user._id)) return fail("You can only remove your own comments.", 403);

    await comment.deleteOne();
    await CirclePost.updateOne({ _id: comment.postId, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });
    return ok({ deleted: true });
  } catch (error) {
    return circleRouteError(error);
  }
}
