import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { listCommunityMembers } from "../../../../../../../lib/people";

export const dynamic = "force-dynamic";

/** A community's members, A to Z. ?q narrows by name or "@handle"; ?limit asks for more (up to 300). */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const search = new URL(request.url).searchParams;
    return ok(await listCommunityMembers(viewer, slug, search.get("q") ?? "", Number(search.get("limit") ?? 30) || 30));
  } catch (error) {
    return handleAppError(error);
  }
}
