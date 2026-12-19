import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { isUsernameAvailable, normaliseUsername } from "../../../../../../lib/usernames";

export const dynamic = "force-dynamic";

/** Is this handle free? "@ada" and "ada" are the same handle. */
export async function GET(request: Request, { params }: { params: Promise<{ handle: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { handle } = await params;
    const username = normaliseUsername(decodeURIComponent(handle));
    if (!username.ok) return ok({ available: false, reason: username.error });
    return ok({ available: await isUsernameAvailable(username.value, viewer.id) });
  } catch (error) {
    return handleAppError(error);
  }
}
