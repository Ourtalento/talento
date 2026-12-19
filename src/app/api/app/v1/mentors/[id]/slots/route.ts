import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { CalUnavailableError, getCalSlots } from "../../../../../../../lib/cal-api";
import { ok } from "../../../../../../../lib/http";
import { addDays, isValidDay, lagosDay } from "../../../../../../../lib/lagos-time";
import { MentorProfile } from "../../../../../../../models/MentorProfile";

export const dynamic = "force-dynamic";

/** Open start times for a call length, from cal.com. ?minutes=30&from=YYYY-MM-DD&to=YYYY-MM-DD (up to 14 days). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAppUser(request);
    const { id } = await params;
    const search = new URL(request.url).searchParams;
    const minutes = Number(search.get("minutes") ?? 30);
    const from = search.get("from") ?? lagosDay();
    const to = search.get("to") ?? addDays(from, 6);
    if (!isValidDay(from) || !isValidDay(to) || to < from || to > addDays(from, 13)) {
      throw new AppApiError("Choose up to 14 days.", 400);
    }
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Mentor not found.", 404);
    const profile = await MentorProfile.findOne({ userId: id, published: true });
    const callType = profile?.callTypes.find((c: { minutes: number }) => c.minutes === minutes);
    if (!callType) throw new AppApiError("That call length isn’t offered.", 404);

    // Leave at least two hours' notice.
    const earliest = Date.now() + 2 * 60 * 60 * 1000;
    const slots = (await getCalSlots(callType.calEventTypeId, from, to)).filter((s) => Date.parse(s) >= earliest);
    return ok({ minutes, slots });
  } catch (error) {
    if (error instanceof CalUnavailableError) return handleAppError(new AppApiError("Booking isn’t open yet. Try again soon.", 503));
    return handleAppError(error);
  }
}
