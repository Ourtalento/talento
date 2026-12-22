import { requireAppStaff } from "../../../../../../../../lib/app-staff";
import { handleAppError, readJson } from "../../../../../../../../lib/app-http";
import { unbanFromCommunity } from "../../../../../../../../lib/community-admin";
import { ok } from "../../../../../../../../lib/http";

/** Let someone back into the community. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await requireAppStaff(request, ["manager"]);
    const { slug } = await params;
    const body = await readJson(request);
    await unbanFromCommunity(user, slug, String(body.userId ?? ""));
    return ok({ unbanned: true });
  } catch (error) {
    return handleAppError(error);
  }
}
