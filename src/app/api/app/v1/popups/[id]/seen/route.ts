import { AppApiError, requireAppUser } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { ok } from "../../../../../../../lib/http";
import { markPopupSeen, PopupError } from "../../../../../../../lib/popups";

/** The member closed the pop-up, or tapped its button ({ clicked: true }). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAppUser(request);
    const { id } = await params;
    const body = await readJson(request).catch(() => ({}) as Record<string, unknown>);
    await markPopupSeen(user._id, id, body.clicked === true);
    return ok({ seen: true });
  } catch (error) {
    if (error instanceof PopupError) return handleAppError(new AppApiError(error.message, error.status));
    return handleAppError(error);
  }
}
