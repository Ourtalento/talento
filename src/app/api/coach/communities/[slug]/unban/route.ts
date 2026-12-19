import { requireCoach } from "../../../../../../lib/coaching";
import { unbanFromCommunity } from "../../../../../../lib/community-admin";
import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";

/** Lets a removed member back into the community: { userId }. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    await unbanFromCommunity(coach, slug, String(body.userId ?? ""));
    return ok({ unbanned: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
