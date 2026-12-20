import { requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { markAllNotificationsRead } from "../../../../../../lib/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    return ok(await markAllNotificationsRead(user._id));
  } catch (error) {
    return handleAppError(error);
  }
}
