import { Types } from "mongoose";
import { Task } from "../models/Task";
import { addDays, daysBetween, lagosDay } from "./lagos-time";

export type DayStatus = "done" | "missed" | "today" | "upcoming" | "rest";

/** How many days of history the Growth Score looks at. */
export const SCORE_WINDOW_DAYS = 28;
/** A streak this long counts fully towards the score. */
const STREAK_FOR_FULL_MARKS = 14;

export type DayTotals = Map<string, { total: number; done: number }>;

export async function totalsByDay(userId: Types.ObjectId | string, from: string, to: string): Promise<DayTotals> {
  const rows = await Task.aggregate<{ _id: string; total: number; done: number }>([
    { $match: { userId: new Types.ObjectId(String(userId)), day: { $gte: from, $lte: to } } },
    { $group: { _id: "$day", total: { $sum: 1 }, done: { $sum: { $cond: ["$done", 1, 0] } } } },
  ]);
  return new Map(rows.map((r) => [r._id, { total: r.total, done: r.done }]));
}

/**
 * A day counts as shown-up when it had tasks and every one was done. Days with
 * no tasks are rest days: they neither break nor extend a streak (up to a week).
 */
export function statusOf(totals: DayTotals, day: string, today: string): DayStatus {
  const t = totals.get(day);
  if (day > today) return "upcoming";
  if (!t || t.total === 0) return day === today ? "today" : "rest";
  if (t.done === t.total) return "done";
  return day === today ? "today" : "missed";
}

/** More rest days in a row than this end a streak. */
const MAX_REST_DAYS = 7;

/** Consecutive shown-up days ending today (or yesterday, while today is still open). */
export function streakAt(totals: DayTotals, today: string) {
  let streak = 0;
  let rest = 0;
  let day = today;
  // Today only counts once it is finished; an unfinished today doesn't break it.
  if (statusOf(totals, today, today) === "done") streak += 1;
  for (let i = 0; i < 400; i += 1) {
    day = addDays(day, -1);
    const status = statusOf(totals, day, today);
    if (status === "done") {
      streak += 1;
      rest = 0;
    } else if (status === "rest" && rest < MAX_REST_DAYS) {
      rest += 1;
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Growth Score, 0 to 100: 70% is the share of tasks finished over the last 28
 * days, 30% is the current streak (full marks at 14 days). It rises with steady
 * work and falls when people slip.
 */
/**
 * Completion only counts fully once there are this many days of tasks behind
 * it, so finishing everything on day one doesn't jump straight to 72.
 */
export const SETTLE_DAYS = 7;

export function scorePartsAt(totals: DayTotals, today: string) {
  let total = 0;
  let done = 0;
  let activeDays = 0;
  for (const day of daysBetween(addDays(today, -(SCORE_WINDOW_DAYS - 1)), today)) {
    const t = totals.get(day);
    if (!t) continue;
    // Today's unfinished tasks don't count against you yet.
    if (day === today && t.done < t.total) {
      done += t.done;
      total += t.done;
      if (t.done) activeDays += 1;
      continue;
    }
    total += t.total;
    done += t.done;
    if (t.total) activeDays += 1;
  }
  const completion = total ? done / total : 0;
  const settled = Math.min(activeDays, SETTLE_DAYS) / SETTLE_DAYS;
  const streak = Math.min(streakAt(totals, today), STREAK_FOR_FULL_MARKS) / STREAK_FOR_FULL_MARKS;
  return { completion, streak, score: Math.round(100 * (0.7 * completion * settled + 0.3 * streak)) };
}

function scoreAt(totals: DayTotals, today: string) {
  return scorePartsAt(totals, today).score;
}

/** Streak, Growth Score and its change over the week, and this month's tracker. */
/** The streak ending on `day`, counting `day` itself if it is finished. */
export async function streakEndingOn(userId: Types.ObjectId | string, day: string) {
  const totals = await totalsByDay(userId, addDays(day, -400), day);
  return streakAt(totals, day);
}

export async function getProgress(userId: Types.ObjectId | string, now = new Date()) {
  const today = lagosDay(now);
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastOfMonth = addDays(`${addDays(monthStart, 32).slice(0, 7)}-01`, -1);
  // Enough history for a long streak and last week's score.
  const from = addDays(today, -400);
  const totals = await totalsByDay(userId, from < monthStart ? from : monthStart, lastOfMonth);

  const weekAgo = addDays(today, -7);
  const score = scoreAt(totals, today);
  const lastWeek = scoreAt(totals, weekAgo);
  const days = daysBetween(monthStart, lastOfMonth).map((day) => ({
    day,
    status: statusOf(totals, day, today),
  }));

  return {
    today,
    streakDays: streakAt(totals, today),
    score,
    weeklyChange: score - lastWeek,
    month: {
      days,
      showedUp: days.filter((d) => d.status === "done").length,
      missed: days.filter((d) => d.status === "missed").length,
    },
  };
}

export type Progress = Awaited<ReturnType<typeof getProgress>>;
