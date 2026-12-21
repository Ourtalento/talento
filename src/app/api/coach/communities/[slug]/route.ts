import { requireCoach } from "../../../../../lib/coaching";
import { deleteCommunity, setCommunityPublished, updateCommunity } from "../../../../../lib/community-admin";
import { ok } from "../../../../../lib/http";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

type Context = { params: Promise<{ slug: string }> };

/** Edits a community: details, pinned prompt, rules, moderators and whether it is listed. */
export async function PUT(request: Request, { params }: Context) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const community = await updateCommunity(coach, slug, await request.json().catch(() => ({})));
    return ok({ slug: community.slug });
  } catch (error) {
    return teamRouteError(error);
  }
}

/** Lists or hides a community: { published: boolean }. */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    const community = await setCommunityPublished(coach, slug, body.published === true);
    return ok({ slug: community.slug, published: community.published });
  } catch (error) {
    return teamRouteError(error);
  }
}

/** Deletes a community: { confirm: its name }. */
export async function DELETE(request: Request, { params }: Context) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    return ok(await deleteCommunity(coach, slug, body.confirm));
  } catch (error) {
    return teamRouteError(error);
  }
}
