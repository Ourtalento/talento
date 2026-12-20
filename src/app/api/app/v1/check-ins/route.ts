import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { lagosDay, mondayOf } from "../../../../../lib/lagos-time";
import { WeeklyCheckIn } from "../../../../../models/WeeklyCheckIn";
import { awardForCheckIn } from "../../../../../lib/points-earning";

export const dynamic = "force-dynamic";

const MOODS = ["rough", "meh", "okay", "good", "great"];
const ENERGY = ["low", "steady", "high"];

function toView(c: { _id: unknown; weekOf: string; mood: string; energy: string; wins?: string | null; blockers?: string | null; focus?: string[]; coachReply?: string | null; createdAt?: Date | null }) {
  return {
    id: String(c._id),
    weekOf: c.weekOf,
    mood: c.mood,
    energy: c.energy,
    wins: c.wins ?? "",
    blockers: c.blockers ?? "",
    focus: c.focus ?? [],
    coachReply: c.coachReply ?? "",
    submittedAt: c.createdAt ?? null,
  };
}

/** Recent Sunday check-ins, newest first, and whether this week's is done. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const checkIns = await WeeklyCheckIn.find({ userId: user._id }).sort({ weekOf: -1 }).limit(12);
    const thisWeek = mondayOf(lagosDay());
    return ok({ checkIns: checkIns.map((c) => toView(c.toObject())), thisWeekDone: checkIns.some((c) => c.weekOf === thisWeek) });
  } catch (error) {
    return handleAppError(error);
  }
}

/** This week's check-in. Sending again the same week updates it. */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    if (!MOODS.includes(String(body.mood))) throw new AppApiError("Pick how the week felt.", 400);
    if (!ENERGY.includes(String(body.energy))) throw new AppApiError("Pick your energy level.", 400);
    const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1000) : "");
    const weekOf = mondayOf(lagosDay());
    const checkIn = await WeeklyCheckIn.findOneAndUpdate(
      { userId: user._id, weekOf },
      {
        $set: {
          mood: body.mood,
          energy: body.energy,
          wins: text(body.wins),
          blockers: text(body.blockers),
          focus: Array.isArray(body.focus) ? body.focus.slice(0, 5).map((f) => text(f).slice(0, 120)).filter(Boolean) : [],
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await awardForCheckIn(user._id, weekOf);
    return ok({ checkIn: toView(checkIn.toObject()) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
