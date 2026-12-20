import { Types } from "mongoose";
import { awardPoints } from "./points";
import { streakEndingOn } from "./progress";
import { Task } from "../models/Task";

/**
 * The places that give Growth points, one function per action. Each is safe
 * to call more than once for the same thing: the ledger key stops repeats.
 */

type Id = Types.ObjectId | string;

/** After a task is ticked: the day's bonus once every task that day is done, and any streak milestone. */
export async function awardForTaskDay(userId: Id, day: string, now = new Date()) {
  const [total, open] = await Promise.all([Task.countDocuments({ userId, day }), Task.countDocuments({ userId, day, done: { $ne: true } })]);
  if (!total || open) return { awarded: 0 };
  let awarded = (await awardPoints(userId, "tasks_day", `tasks_day:${day}`, now)).awarded;

  const streak = await streakEndingOn(userId, day);
  // 30, 60, … earn the bigger bonus; other multiples of 7 the smaller one.
  if (streak > 0 && streak % 30 === 0) awarded += (await awardPoints(userId, "streak_30", `streak:${day}:${streak}`, now)).awarded;
  else if (streak > 0 && streak % 7 === 0) awarded += (await awardPoints(userId, "streak_7", `streak:${day}:${streak}`, now)).awarded;
  return { awarded };
}

export const awardForProof = (userId: Id, proofId: Id) => awardPoints(userId, "proof_approved", `proof:${proofId}`);

export const awardForCheckIn = (userId: Id, weekOf: string) => awardPoints(userId, "sunday_check_in", `check_in:${weekOf}`);

export const awardForClass = (userId: Id, classId: Id) => awardPoints(userId, "class_attended", `class:${classId}`);

export const awardForEvent = (userId: Id, eventId: Id) => awardPoints(userId, "event_attended", `event:${eventId}`);
