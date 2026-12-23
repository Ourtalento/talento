import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { addDays, isValidDay, lagosDay } from "../../../../../lib/lagos-time";
import { getActiveGoal, readTimeRange, toAppTask, visibleTaskFilter } from "../../../../../lib/showing-up";
import { Goal } from "../../../../../models/Goal";
import { Task } from "../../../../../models/Task";

export const dynamic = "force-dynamic";

/** Tasks for one day (?day=) or a range (?from=&to=, at most 62 days). Defaults to today. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    const params = new URL(request.url).searchParams;
    const today = lagosDay();
    const from = params.get("from") ?? params.get("day") ?? today;
    const to = params.get("to") ?? params.get("day") ?? from;
    if (!isValidDay(from) || !isValidDay(to) || to < from || to > addDays(from, 62)) {
      throw new AppApiError("Choose a day, or a range of up to 62 days.", 400);
    }
    const filter: Record<string, unknown> = { userId: user._id, day: { $gte: from, $lte: to }, ...(await visibleTaskFilter(user)) };
    const goalId = params.get("goalId");
    if (goalId && Types.ObjectId.isValid(goalId)) filter.goalId = goalId;
    const tasks = await Task.find(filter).sort({ day: 1, position: 1, createdAt: 1 });
    return ok({ tasks: tasks.map((t) => toAppTask(t.toObject())) });
  } catch (error) {
    return handleAppError(error);
  }
}

/**
 * A task the member adds for themself. `day` is its deadline date (today by
 * default, up to a year ahead); `startTime` and `dueTime` optional "HH:mm"
 * times on that day ("from 10:00 to 12:00").
 */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 200) : "";
    if (!title) throw new AppApiError("Name the task.", 400);
    const day = body.day === undefined ? lagosDay() : body.day;
    if (!isValidDay(day) || day < addDays(lagosDay(), -1)) throw new AppApiError("Pick today or a later day.", 400);
    if (day > addDays(lagosDay(), 365)) throw new AppApiError("Pick a deadline within a year.", 400);
    const { startTime, dueTime } = readTimeRange(body.startTime, body.dueTime);
    const minutes = Number(body.minutes ?? 30);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) throw new AppApiError("Minutes must be between 1 and 480.", 400);

    const goal =
      typeof body.goalId === "string" && Types.ObjectId.isValid(body.goalId)
        ? await Goal.findOne({ _id: body.goalId, userId: user._id })
        : await getActiveGoal(user._id);
    if (!goal) throw new AppApiError("Set a goal first.", 409);

    const position = await Task.countDocuments({ userId: user._id, day });
    const task = await Task.create({
      userId: user._id,
      goalId: goal._id,
      day,
      title,
      minutes,
      tip: typeof body.tip === "string" ? body.tip.trim().slice(0, 300) : "",
      startTime,
      dueTime,
      details: typeof body.details === "string" ? body.details.trim().slice(0, 2000) : "",
      position,
      createdBy: { kind: "user", userId: user._id },
    });
    return ok({ task: toAppTask(task.toObject()) }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
