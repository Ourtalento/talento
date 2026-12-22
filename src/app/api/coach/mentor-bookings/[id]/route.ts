import { Types } from "mongoose";
import { sendPushToUser } from "../../../../../lib/app-push";
import { isLeadOrAdmin } from "../../../../../lib/coaching";
import { requirePortalUser } from "../../../../../lib/staff";
import { ok } from "../../../../../lib/http";
import { teamRouteError, TeamActionError } from "../../../../../lib/showing-up-admin";
import { MentorBooking } from "../../../../../models/MentorBooking";

/** The mentor writes the action items after a call; the member sees them in the app. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requirePortalUser(["coach", "mentor"]);
    const { id } = await params;
    const booking = Types.ObjectId.isValid(id) ? await MentorBooking.findById(id) : null;
    if (!booking || (!isLeadOrAdmin(coach) && String(booking.mentorId) !== String(coach._id))) throw new TeamActionError("Call not found.", 404);
    const body = await request.json().catch(() => ({}));
    const items = (Array.isArray(body.actionItems) ? body.actionItems : String(body.actionItems ?? "").split("\n"))
      .map((item: unknown) => String(item).trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, 10);
    const first = !booking.actionItems.length && items.length > 0;
    booking.actionItems = items;
    await booking.save();
    if (first) {
      await sendPushToUser(String(booking.userId), {
        title: "Your call notes are ready",
        body: `${items.length} action item${items.length === 1 ? "" : "s"} from your mentor call.`,
        data: { url: "/sessions" },
      });
    }
    return ok({ actionItems: items });
  } catch (error) {
    return teamRouteError(error);
  }
}
