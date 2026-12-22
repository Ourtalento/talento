import { ok } from "../../../../../../../lib/http";
import { teamRouteError } from "../../../../../../../lib/showing-up-admin";
import { unbanFromCommunity } from "../../../../../../../lib/community-admin";
import { requirePortalUser } from "../../../../../../../lib/staff";

/** Lets someone back into the community. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requirePortalUser(["manager"]);
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    await unbanFromCommunity(user, slug, String(body.userId ?? ""));
    return ok({ unbanned: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
