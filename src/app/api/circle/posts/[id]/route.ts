import { circleRouteError, isObjectId, requireCircleMember } from "../../../../../lib/circle-feed";
import { fail, ok } from "../../../../../lib/http";
import { CirclePost } from "../../../../../models/CirclePost";

type Params = { params: Promise<{ id: string }> };

/** Coaches pin or unpin a post. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { moderator } = await requireCircleMember();
    if (!moderator) return fail("Only coaches can pin posts.", 403);
    const { id } = await params;
    if (!isObjectId(id)) return fail("Post not found.", 404);

    const body = await request.json().catch(() => ({}));
    if (typeof body.pinned !== "boolean") return fail("Say whether the post is pinned.");
    const post = await CirclePost.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: { pinned: body.pinned } }, { new: true });
    if (!post) return fail("Post not found.", 404);
    return ok({ pinned: post.pinned });
  } catch (error) {
    return circleRouteError(error);
  }
}

/** Authors remove their own posts; coaches can remove any. */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { user, moderator } = await requireCircleMember();
    const { id } = await params;
    if (!isObjectId(id)) return fail("Post not found.", 404);

    const post = await CirclePost.findOne({ _id: id, deletedAt: null });
    if (!post) return fail("Post not found.", 404);
    if (!moderator && String(post.authorId) !== String(user._id)) return fail("You can only remove your own posts.", 403);

    post.deletedAt = new Date();
    post.pinned = false;
    await post.save();
    return ok({ deleted: true });
  } catch (error) {
    return circleRouteError(error);
  }
}
