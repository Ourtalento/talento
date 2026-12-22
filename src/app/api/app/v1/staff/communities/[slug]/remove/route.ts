import { requireAppStaff } from "../../../../../../../../lib/app-staff";
import { handleAppError, readJson } from "../../../../../../../../lib/app-http";
import { removeFromManagedCommunity } from "../../../../../../../../lib/community-manager";
import { ok } from "../../../../../../../../lib/http";

/** Take a member out of the community; they can't rejoin until let back in. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAppStaff(request, ["manager"]);
    const { slug } = await params;
    const body = await readJson(request);
    await removeFromManagedCommunity(user, slug, String(body.userId ?? ""));
    return ok({ removed: true });
  } catch (error) {
    return handleAppError(error);
  }
}
