import { Types } from "mongoose";
import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError, noContent, readJson } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { addDays, isValidDay, lagosDay } from "../../../../../../lib/lagos-time";
import { awardForTaskDay } from "../../../../../../lib/points-earning";
import { readTimeRange, toAppTask, visibleTaskFilter } from "../../../../../../lib/showing-up";
import { Goal } from "../../../../../../models/Goal";
import { Task } from "../../../../../../models/Task";

export const dynamic = "force-dynamic";

async function findTask(request: Request, params: Promise<{ id: string }>) {
  const user = await requireAppUser(request);
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Task not found.", 404);
  const task = await Task.findOne({ _id: id, userId: user._id });
  if (!task) throw new AppApiError("Task not found.", 404);
  return task;
}

/** One task with its goal's title: the task's own screen in the app. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAppUser(request);
    const { id } = await params;
    if (!Types.ObjectId.isValid(id)) throw new AppApiError("Task not found.", 404);
    const task = await Task.findOne({ _id: id, userId: user._id, ...(await visibleTaskFilter(user)) });
    if (!task) throw new AppApiError("Task not found.", 404);
    const goal = await Goal.findOne({ _id: task.goalId, userId: user._id }, { title: 1 }).lean<{ title: string }>();
    return ok({ task: toAppTask(task.toObject()), goal: goal ? { id: String(task.goalId), title: goal.title } : null });
  } catch (error) {
    return handleAppError(error);
  }
}

/**
 * Tick a task done or not done. Only today's and yesterday's tasks can change,
 * so past days (and the streak built on them) stay as they were.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const task = await findTask(request, params);
    const body = await readJson(request);
    if (task.day < addDays(lagosDay(), -1)) throw new AppApiError("Past days can’t be changed.", 409);
    if (typeof body.done === "boolean") {
      task.done = body.done;
      task.doneAt = body.done ? new Date() : null;
    }
    // People can edit the wording of tasks they added themselves.
    if (task.createdBy?.kind === "user") {
      if (typeof body.title === "string" && body.title.trim()) task.title = body.title.trim().slice(0, 200);
      const minutes = Number(body.minutes);
      if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 480) task.minutes = minutes;
      // Moving the deadline: any day from today to a year ahead, and an optional time.
      if (body.day !== undefined) {
        if (!isValidDay(body.day) || body.day < lagosDay() || body.day > addDays(lagosDay(), 365)) {
          throw new AppApiError("Pick a deadline between today and a year from now.", 400);
        }
        task.day = body.day;
      }
      if (body.startTime !== undefined || body.dueTime !== undefined) {
        const range = readTimeRange(
          body.startTime !== undefined ? body.startTime : task.startTime,
          body.dueTime !== undefined ? body.dueTime : task.dueTime
        );
        task.startTime = range.startTime;
        task.dueTime = range.dueTime;
      }
      if (typeof body.details === "string") task.details = body.details.trim().slice(0, 2000);
    }
    await task.save();
    // Points for finishing the day (and any streak milestone). Unticking never takes them back.
    if (body.done === true) await awardForTaskDay(task.userId, task.day);
    return ok({ task: toAppTask(task.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}

/** Remove a task the member added. Tasks from the team or a mentor stay. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const task = await findTask(request, params);
    if (task.createdBy?.kind !== "user") throw new AppApiError("Tasks from your coach can’t be deleted.", 403);
    await task.deleteOne();
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
