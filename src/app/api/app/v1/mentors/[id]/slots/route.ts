import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { getHostSlots } from "../../../../../../../lib/booking-slots";
import { ok } from "../../../../../../../lib/http";
import { addDays, lagosDay } from "../../../../../../../lib/lagos-time";
import { MentorProfile } from "../../../../../../../models/MentorProfile";

export const dynamic = "force-dynamic";

/**
 * Open start times for a call length, from Ourtalento's own calendar.
 * ?minutes=30&from=YYYY-MM-DD&to=YYYY-MM-DD (up to two months). `days` lists
 * every day, an empty one meaning nothing is free, for the calendar view.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAppUser(request);
    const { id } = await params;
    const search = new URL(request.url).searchParams;
    const minutes = Number(search.get("minutes") ?? 30);
    const from = search.get("from") ?? lagosDay();
    const to = search.get("to") ?? addDays(from, 6);
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Mentor not found.", 404);
    const profile = await MentorProfile.findOne({ userId: id, published: true }, { callTypes: 1 });
    const offered = profile?.callTypes.some((c: { minutes: number }) => c.minutes === minutes);
    if (!offered) throw new AppApiError("That call length isn’t offered.", 404);

    const days = await getHostSlots(id, minutes, from, to);
    return ok({ minutes, days, slots: days.flatMap((d) => d.slots) });
  } catch (error) {
    return handleAppError(error);
  }
}
