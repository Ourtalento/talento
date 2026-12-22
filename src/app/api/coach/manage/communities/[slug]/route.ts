import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";
import { managerCommunityDetail, updateManagedCommunity } from "../../../../../../lib/community-manager";
import { requirePortalUser } from "../../../../../../lib/staff";

/** One community a manager runs: details, members, banned people and recent chat. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requirePortalUser(["manager"]);
    const { slug } = await params;
    return ok(await managerCommunityDetail(user, slug));
  } catch (error) {
    return teamRouteError(error);
  }
}

/** A manager edits the tagline, description, rules and weekly prompt. */
export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requirePortalUser(["manager"]);
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    await updateManagedCommunity(user, slug, body);
    return ok(await managerCommunityDetail(user, slug));
  } catch (error) {
    return teamRouteError(error);
  }
}
