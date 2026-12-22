import { Types } from "mongoose";
import { sendPushToUser } from "../../../../../../../lib/app-push";
import { requireAppStaff } from "../../../../../../../lib/app-staff";
import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { isLeadOrAdmin } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";
import { MentorBooking } from "../../../../../../../models/MentorBooking";

/** After a call, the mentor writes the action items; the member sees them in the app. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAppStaff(request, ["coach", "mentor"]);
    const { id } = await params;
    const booking = Types.ObjectId.isValid(id) ? await MentorBooking.findById(id) : null;
    if (!booking || (!isLeadOrAdmin(user) && String(booking.mentorId) !== String(user._id))) throw new AppApiError("Call not found.", 404);
    const body = await readJson(request);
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
    return handleAppError(error);
  }
}
