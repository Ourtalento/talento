import { requireAppStaff } from "../../../../../../../lib/app-staff";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { managerCommunityDetail, updateManagedCommunity } from "../../../../../../../lib/community-manager";
import { ok } from "../../../../../../../lib/http";

export const dynamic = "force-dynamic";

/** One community the manager runs: its words, members, removed people and recent chat. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAppStaff(request, ["manager"]);
    const { slug } = await params;
    return ok(await managerCommunityDetail(user, slug));
  } catch (error) {
    return handleAppError(error);
  }
}

/** Edit the tagline, about, rules and pinned prompt. */
export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAppStaff(request, ["manager"]);
    const { slug } = await params;
    await updateManagedCommunity(user, slug, await readJson(request));
    return ok(await managerCommunityDetail(user, slug));
  } catch (error) {
    return handleAppError(error);
  }
}
