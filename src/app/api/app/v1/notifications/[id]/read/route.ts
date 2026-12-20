import { requireAppUser } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { ok } from "../../../../../../../lib/http";
import { markNotificationRead } from "../../../../../../../lib/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAppUser(request);
    const { id } = await params;
    return ok(await markNotificationRead(user._id, id));
  } catch (error) {
    return handleAppError(error);
  }
}
