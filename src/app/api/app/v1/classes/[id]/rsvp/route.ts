import { Types } from "mongoose";
import { AppApiError } from "../../../../../../../lib/app-auth";
import { readJson } from "../../../../../../../lib/app-http";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { CircleEvent } from "../../../../../../../models/CircleEvent";

/** Say you're going to a live class, or take it back. Members only. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    if (!viewer.member) throw new AppApiError("Live classes are for Growth Circle members.", 403);
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Class not found.", 404);
    const going = (await readJson(request)).going !== false;
    const event = await CircleEvent.findOneAndUpdate(
      { _id: id, cancelledAt: null },
      going ? { $addToSet: { rsvpUserIds: viewer.id } } : { $pull: { rsvpUserIds: viewer.id } },
      { new: true }
    );
    if (!event) throw new AppApiError("Class not found.", 404);
    return ok({ going, rsvpCount: event.rsvpUserIds.length });
  } catch (error) {
    return catalogueAppError(error);
  }
}
