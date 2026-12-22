import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";
import { removeManagedMessage } from "../../../../../../lib/community-manager";
import { requirePortalUser } from "../../../../../../lib/staff";

/** Removes a message from a community chat the manager runs. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePortalUser(["manager"]);
    const { id } = await params;
    await removeManagedMessage(user, id);
    return ok({ removed: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
