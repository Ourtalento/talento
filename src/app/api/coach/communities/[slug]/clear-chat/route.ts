import { requireCoach } from "../../../../../../lib/coaching";
import { clearCommunityChat } from "../../../../../../lib/community-admin";
import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";

/** Deletes every message in a community's chat: { confirm: its name }. Admins and the lead coach only. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    return ok(await clearCommunityChat(coach, slug, body.confirm));
  } catch (error) {
    return teamRouteError(error);
  }
}
