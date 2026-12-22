import { ok } from "../../../../../../../lib/http";
import { teamRouteError } from "../../../../../../../lib/showing-up-admin";
import { removeFromManagedCommunity } from "../../../../../../../lib/community-manager";
import { requirePortalUser } from "../../../../../../../lib/staff";

/** Takes a member out of the community and keeps them out. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requirePortalUser(["manager"]);
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    await removeFromManagedCommunity(user, slug, String(body.userId ?? ""));
    return ok({ removed: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
