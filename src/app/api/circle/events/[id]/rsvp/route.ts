import { circleRouteError, isObjectId, requireCircleMember } from "../../../../../../lib/circle-feed";
import { fail, ok } from "../../../../../../lib/http";
import { CircleEvent } from "../../../../../../models/CircleEvent";

/** Say you're going to a session, or change your mind. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireCircleMember();
    const { id } = await params;
    if (!isObjectId(id)) return fail("Session not found.", 404);

    const body = await request.json().catch(() => ({}));
    const going = body.going !== false;
    const event = await CircleEvent.findOneAndUpdate(
      { _id: id, cancelledAt: null },
      going ? { $addToSet: { rsvpUserIds: user._id } } : { $pull: { rsvpUserIds: user._id } },
      { new: true }
    );
    if (!event) return fail("Session not found.", 404);
    return ok({ going, rsvpCount: event.rsvpUserIds.length });
  } catch (error) {
    return circleRouteError(error);
  }
}
