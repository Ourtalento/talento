import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { listNotifications } from "../../../../../lib/notifications";

export const dynamic = "force-dynamic";

/** The signed-in person's inbox, newest first, with how many are unread. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const params = new URL(request.url).searchParams;
    return ok(
      await listNotifications(user._id, {
        before: params.get("before") ?? "",
        limit: Number(params.get("limit") ?? 30),
      })
    );
  } catch (error) {
    return handleAppError(error);
  }
}
