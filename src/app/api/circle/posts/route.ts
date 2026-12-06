import { MEMBER_CATEGORIES, isHttpUrl, loadAuthors } from "../../../../lib/circle";
import { circleRouteError, isPostingTooFast, loadFeed, requireCircleMember, toCirclePost } from "../../../../lib/circle-feed";
import { fail, ok } from "../../../../lib/http";
import { CirclePost, type CircleCategory } from "../../../../models/CirclePost";

export async function GET(request: Request) {
  try {
    const { user, moderator } = await requireCircleMember();
    const params = new URL(request.url).searchParams;
    const beforeParam = params.get("before");
    const before = beforeParam ? new Date(beforeParam) : null;
    if (before && Number.isNaN(before.getTime())) return fail("Invalid cursor.");
    return ok(await loadFeed({ viewer: { id: String(user._id), moderator }, category: params.get("category"), before }));
  } catch (error) {
    return circleRouteError(error);
  }
}

/** Share a win, question, opportunity or accountability update. Coaches can also announce. */
export async function POST(request: Request) {
  try {
    const { user, moderator } = await requireCircleMember();
    const body = await request.json().catch(() => ({}));
    const text = String(body.body ?? "").trim();
    const linkUrl = String(body.linkUrl ?? "").trim();
    const category = String(body.category ?? "win") as CircleCategory;

    const allowed: CircleCategory[] = moderator ? [...MEMBER_CATEGORIES, "announcement"] : MEMBER_CATEGORIES;
    if (!allowed.includes(category)) return fail("Choose a category.");
    if (!text) return fail("Write something first.");
    if (text.length > 4000) return fail("Keep posts under 4,000 characters.");
    if (linkUrl && !isHttpUrl(linkUrl)) return fail("Links must start with https://");
    if (!moderator && (await isPostingTooFast("post", user._id))) {
      return fail("You've posted a lot in the last hour. Take a breather and try again soon.", 429);
    }

    const post = await CirclePost.create({
      authorId: user._id,
      category,
      body: text,
      linkUrl,
      pinned: moderator && category === "announcement" && Boolean(body.pinned),
    });
    const authors = await loadAuthors([user._id]);
    return ok({ post: toCirclePost(post, authors, { id: String(user._id), moderator }) }, 201);
  } catch (error) {
    return circleRouteError(error);
  }
}
