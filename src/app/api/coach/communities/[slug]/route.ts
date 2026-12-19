import { requireCoach } from "../../../../../lib/coaching";
import { updateCommunity } from "../../../../../lib/community-admin";
import { ok } from "../../../../../lib/http";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

/** Edits a community: details, pinned prompt, rules, moderators and whether it is listed. */
export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const community = await updateCommunity(coach, slug, await request.json().catch(() => ({})));
    return ok({ slug: community.slug });
  } catch (error) {
    return teamRouteError(error);
  }
}
