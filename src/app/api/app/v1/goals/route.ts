import { joinFocusCommunity } from "../../../../../lib/communities";
import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { toAppGoal } from "../../../../../lib/showing-up";
import { Goal } from "../../../../../models/Goal";

export const dynamic = "force-dynamic";

const MAX_ACTIVE_GOALS = 5;

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** The member's goals, newest first. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const goals = await Goal.find({ userId: user._id, status: { $ne: "archived" } }).sort({ createdAt: -1 });
    return ok({ goals: goals.map((g) => toAppGoal(g.toObject())) });
  } catch (error) {
    return handleAppError(error);
  }
}

/** A goal the member sets themself, e.g. at the end of setup. */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const title = text(body.title, 200);
    if (!title) throw new AppApiError("Say what you want to achieve.", 400);
    if ((await Goal.countDocuments({ userId: user._id, status: "active" })) >= MAX_ACTIVE_GOALS) {
      throw new AppApiError(`You can work on up to ${MAX_ACTIVE_GOALS} goals at once. Finish or archive one first.`, 409);
    }
    const months = Number(body.timeframeMonths);
    const goal = await Goal.create({
      userId: user._id,
      title,
      focus: text(body.focus, 60),
      challenge: text(body.challenge, 200),
      timeframeMonths: Number.isInteger(months) && months >= 1 && months <= 24 ? months : 3,
      weeklyHours: text(body.weeklyHours, 20),
      level: text(body.level, 40),
      blockers: Array.isArray(body.blockers) ? body.blockers.slice(0, 10).map((b) => text(b, 60)).filter(Boolean) : [],
      createdBy: { kind: "user", userId: user._id },
    });
    // Their focus decides their community (Career, Personal Branding, …), if they haven't one yet.
    await joinFocusCommunity(user._id, goal.focus);
    return ok({ goal: toAppGoal(goal.toObject()) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
