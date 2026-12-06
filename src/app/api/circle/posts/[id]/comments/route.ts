import { loadAuthors } from "../../../../../../lib/circle";
import { circleRouteError, isObjectId, isPostingTooFast, loadComments, requireCircleMember } from "../../../../../../lib/circle-feed";
import { fail, ok } from "../../../../../../lib/http";
import { CircleComment } from "../../../../../../models/CircleComment";
import { CirclePost } from "../../../../../../models/CirclePost";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { user, moderator } = await requireCircleMember();
    const { id } = await params;
    if (!isObjectId(id) || !(await CirclePost.exists({ _id: id, deletedAt: null }))) return fail("Post not found.", 404);
    return ok({ comments: await loadComments(id, { id: String(user._id), moderator }) });
  } catch (error) {
    return circleRouteError(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { user, moderator } = await requireCircleMember();
    const { id } = await params;
    if (!isObjectId(id)) return fail("Post not found.", 404);

    const body = await request.json().catch(() => ({}));
    const text = String(body.body ?? "").trim();
    if (!text) return fail("Write a comment first.");
    if (text.length > 2000) return fail("Keep comments under 2,000 characters.");
    if (!moderator && (await isPostingTooFast("comment", user._id))) {
      return fail("You've commented a lot in the last hour. Try again soon.", 429);
    }

    const post = await CirclePost.findOneAndUpdate({ _id: id, deletedAt: null }, { $inc: { commentCount: 1 } });
    if (!post) return fail("Post not found.", 404);
    const comment = await CircleComment.create({ postId: post._id, authorId: user._id, body: text });
    const authors = await loadAuthors([user._id]);
    return ok(
      {
        comment: {
          id: String(comment._id),
          body: comment.body,
          createdAt: comment.createdAt,
          author: authors.get(String(user._id)),
          canDelete: true,
        },
      },
      201
    );
  } catch (error) {
    return circleRouteError(error);
  }
}
