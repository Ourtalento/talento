import { readJson } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { requirePortalUser } from "../../../../../../lib/staff";
import { deleteSupportReply, supportReplyRouteError, updateSupportReply } from "../../../../../../lib/support-replies";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePortalUser(["support"]);
    const { id } = await params;
    return ok({ reply: await updateSupportReply(id, await readJson(request)) });
  } catch (error) {
    return supportReplyRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePortalUser(["support"]);
    const { id } = await params;
    await deleteSupportReply(id);
    return ok({ deleted: true });
  } catch (error) {
    return supportReplyRouteError(error);
  }
}
