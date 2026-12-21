import { revokeSession } from "../../../../../lib/admin-people";
import { ok } from "../../../../../lib/http";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

/** Ends one app sign-in. The phone is asked to sign in again. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdminUser();
    const { id } = await params;
    await revokeSession(admin, id);
    return ok({ ended: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
