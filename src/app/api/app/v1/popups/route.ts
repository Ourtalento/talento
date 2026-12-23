import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { nextPopupFor } from "../../../../../lib/popups";

export const dynamic = "force-dynamic";

/** The pop-up to show this member now, if any. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    return ok({ popup: await nextPopupFor(user.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
