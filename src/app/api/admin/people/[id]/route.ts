import { deletePerson, personDetail, restorePerson, signOutEverywhere, suspendPerson } from "../../../../../lib/admin-people";
import { ok } from "../../../../../lib/http";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { TeamActionError, teamRouteError } from "../../../../../lib/showing-up-admin";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** One person's app sign-ins, phones and recent history, for the admin drawer. */
export async function GET(_request: Request, { params }: Context) {
  try {
    await requireAdminUser();
    const { id } = await params;
    return ok(await personDetail(id));
  } catch (error) {
    return teamRouteError(error);
  }
}

/** Suspends, restores, or signs someone out everywhere. Admins only; suspending and lifting also need the account passkey. */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const admin = await requireAdminUser();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    if (body.action === "suspend") await suspendPerson(admin, id, body.reason, body.passkey);
    else if (body.action === "restore") await restorePerson(admin, id, body.passkey);
    else if (body.action === "sign_out") await signOutEverywhere(admin, id);
    else throw new TeamActionError("Choose what to do.");
    return ok({ done: true });
  } catch (error) {
    return teamRouteError(error);
  }
}

/** Deletes the account, the same way the app's own delete does. Needs the account passkey. */
export async function DELETE(request: Request, { params }: Context) {
  try {
    const admin = await requireAdminUser();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    await deletePerson(admin, id, body.passkey);
    return ok({ deleted: true });
  } catch (error) {
    return teamRouteError(error);
  }
}
