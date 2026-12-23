import { requireBroadcaster } from "../../../../lib/broadcasts";
import { ok } from "../../../../lib/http";
import { listPopups, popupRouteError, readPopupInput, toAdminPopup } from "../../../../lib/popups";
import { Popup } from "../../../../models/Popup";

export const dynamic = "force-dynamic";

/** All pop-ups, newest first. Admins and the lead coach. */
export async function GET() {
  try {
    await requireBroadcaster();
    return ok({ popups: await listPopups() });
  } catch (error) {
    return popupRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const coach = await requireBroadcaster();
    const input = readPopupInput(await request.json().catch(() => ({})));
    const popup = await Popup.create({ ...input, createdBy: coach._id });
    return ok({ popup: toAdminPopup(popup.toObject()) }, 201);
  } catch (error) {
    return popupRouteError(error);
  }
}
