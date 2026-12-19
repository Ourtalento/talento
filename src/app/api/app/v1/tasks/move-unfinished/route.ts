import { requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { addDays, lagosDay } from "../../../../../../lib/lagos-time";
import { Task } from "../../../../../../models/Task";

export const dynamic = "force-dynamic";

/**
 * Moves today's unfinished tasks to tomorrow. Today then counts as finished if
 * everything left was done, so a hard day can still keep the streak.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const today = lagosDay();
    const tomorrow = addDays(today, 1);
    const start = await Task.countDocuments({ userId: user._id, day: tomorrow });
    const unfinished = await Task.find({ userId: user._id, day: today, done: false }).sort({ position: 1 });
    await Promise.all(
      unfinished.map((task, i) => Task.updateOne({ _id: task._id }, { $set: { day: tomorrow, position: start + i } }))
    );
    return ok({ moved: unfinished.length, to: tomorrow });
  } catch (error) {
    return handleAppError(error);
  }
}
