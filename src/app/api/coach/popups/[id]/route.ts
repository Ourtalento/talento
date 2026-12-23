import { Types } from "mongoose";
import { requireBroadcaster } from "../../../../../lib/broadcasts";
import { ok } from "../../../../../lib/http";
import { PopupError, popupRouteError, readPopupInput, toAdminPopup } from "../../../../../lib/popups";
import { Popup, PopupSeen } from "../../../../../models/Popup";

type Params = { params: Promise<{ id: string }> };

async function findPopup(params: Params["params"]) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) throw new PopupError("Pop-up not found.", 404);
  const popup = await Popup.findById(id);
  if (!popup) throw new PopupError("Pop-up not found.", 404);
  return popup;
}

/** Edit a pop-up, or switch it on or off with { active }. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    await requireBroadcaster();
    const popup = await findPopup(params);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (Object.keys(body).length === 1 && typeof body.active === "boolean") popup.active = body.active;
    else popup.set(readPopupInput({ ...toAdminPopup(popup.toObject()), ...body }));
    await popup.save();
    return ok({ popup: toAdminPopup(popup.toObject()) });
  } catch (error) {
    return popupRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    await requireBroadcaster();
    const popup = await findPopup(params);
    await PopupSeen.deleteMany({ popupId: popup._id });
    await popup.deleteOne();
    return ok({ deleted: true });
  } catch (error) {
    return popupRouteError(error);
  }
}
