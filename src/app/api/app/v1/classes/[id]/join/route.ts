import { Types } from "mongoose";
import { AppApiError } from "../../../../../../../lib/app-auth";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { awardForClass } from "../../../../../../../lib/points-earning";
import { CircleEvent } from "../../../../../../../models/CircleEvent";

export const dynamic = "force-dynamic";

/**
 * Join a live class: returns its link while the class is open (from 30 minutes
 * before it starts until it ends), records that the member joined, and gives
 * the attendance points once.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    if (!viewer.member) throw new AppApiError("Live classes are for Growth Circle members.", 403);
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Class not found.", 404);
    const event = await CircleEvent.findOne({ _id: id, cancelledAt: null }).lean<{
      _id: Types.ObjectId;
      startsAt: Date;
      durationMinutes?: number;
      joinUrl?: string;
    }>();
    if (!event) throw new AppApiError("Class not found.", 404);

    const now = Date.now();
    const opensAt = new Date(event.startsAt).getTime() - 30 * 60 * 1000;
    const endsAt = new Date(event.startsAt).getTime() + (event.durationMinutes ?? 60) * 60 * 1000;
    if (now < opensAt) throw new AppApiError("You can join from 30 minutes before the class starts.", 409);
    if (now > endsAt) throw new AppApiError("This class has ended. The recording will be here soon.", 409);
    if (!event.joinUrl) throw new AppApiError("The link isn’t ready yet. Try again in a minute.", 409);

    await CircleEvent.updateOne({ _id: event._id }, { $addToSet: { attendedUserIds: viewer.id } });
    const points = await awardForClass(viewer.id, event._id);
    return ok({ url: event.joinUrl, pointsAwarded: points.awarded });
  } catch (error) {
    return catalogueAppError(error);
  }
}
