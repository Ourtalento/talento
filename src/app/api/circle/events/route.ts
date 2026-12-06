import { CIRCLE_EVENT_LABELS, isHttpUrl } from "../../../../lib/circle";
import { circleRouteError, requireCircleMember } from "../../../../lib/circle-feed";
import { fail, ok } from "../../../../lib/http";
import { CircleEvent } from "../../../../models/CircleEvent";

/** Coaches schedule live Growth Circle sessions. */
export async function POST(request: Request) {
  try {
    const { user, moderator } = await requireCircleMember();
    if (!moderator) return fail("Only coaches can schedule sessions.", 403);

    const body = await request.json().catch(() => ({}));
    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();
    const kind = String(body.kind ?? "group_coaching");
    const startsAt = new Date(String(body.startsAt ?? ""));
    const durationMinutes = Math.round(Number(body.durationMinutes ?? 60));
    const joinUrl = String(body.joinUrl ?? "").trim();

    if (!title) return fail("Give the session a title.");
    if (!(kind in CIRCLE_EVENT_LABELS)) return fail("Choose a session type.");
    if (Number.isNaN(startsAt.getTime())) return fail("Pick a start date and time.");
    if (startsAt.getTime() < Date.now() - 60 * 60 * 1000) return fail("The start time is in the past.");
    if (!Number.isFinite(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) {
      return fail("Sessions run between 15 minutes and 8 hours.");
    }
    if (joinUrl && !isHttpUrl(joinUrl)) return fail("The join link must start with https://");

    const event = await CircleEvent.create({
      title: title.slice(0, 160),
      description: description.slice(0, 4000),
      kind,
      startsAt,
      durationMinutes,
      joinUrl,
      hostId: user._id,
    });
    return ok({ id: String(event._id) }, 201);
  } catch (error) {
    return circleRouteError(error);
  }
}
