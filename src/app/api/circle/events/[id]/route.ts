import { isHttpUrl } from "../../../../../lib/circle";
import { circleRouteError, isObjectId, requireCircleMember } from "../../../../../lib/circle-feed";
import { fail, ok } from "../../../../../lib/http";
import { CircleEvent } from "../../../../../models/CircleEvent";

/** Coaches cancel a session, or add its join link or recording. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { moderator } = await requireCircleMember();
    if (!moderator) return fail("Only coaches can edit sessions.", 403);
    const { id } = await params;
    if (!isObjectId(id)) return fail("Session not found.", 404);

    const event = await CircleEvent.findById(id);
    if (!event) return fail("Session not found.", 404);

    const body = await request.json().catch(() => ({}));
    for (const field of ["joinUrl", "recordingUrl"] as const) {
      if (body[field] === undefined) continue;
      const value = String(body[field]).trim();
      if (value && !isHttpUrl(value)) return fail("Links must start with https://");
      event[field] = value;
    }
    if (body.cancelled !== undefined) event.cancelledAt = body.cancelled ? new Date() : null;

    await event.save();
    return ok({ updated: true });
  } catch (error) {
    return circleRouteError(error);
  }
}
