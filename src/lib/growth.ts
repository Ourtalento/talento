import { Types } from "mongoose";
import { Goal } from "../models/Goal";
import { LessonProgress } from "../models/LessonProgress";
import { LibraryItem } from "../models/LibraryItem";
import { MentorBooking } from "../models/MentorBooking";
import { Message } from "../models/Message";
import { Task } from "../models/Task";
import { addDays, daysBetween, lagosDay } from "./lagos-time";
import { scorePartsAt, statusOf, streakAt, totalsByDay, type DayTotals } from "./progress";

export const GROWTH_RANGES = ["7d", "30d", "90d", "all"] as const;
export type GrowthRange = (typeof GROWTH_RANGES)[number];

const RANGE_DAYS: Record<Exclude<GrowthRange, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
/** Days shown on the activity grid: five full weeks ending today. */
const ACTIVITY_DAYS = 35;
/** More rest days in a row than this end a streak (same rule as the live streak). */
const MAX_REST_DAYS = 7;

export function isGrowthRange(value: unknown): value is GrowthRange {
  return typeof value === "string" && (GROWTH_RANGES as readonly string[]).includes(value);
}

/** Longest run of shown-up days, with up to a week of rest days allowed inside it. */
export function longestStreak(totals: DayTotals, from: string, today: string) {
  let best = 0;
  let run = 0;
  let rest = 0;
  for (const day of daysBetween(from, today)) {
    const status = statusOf(totals, day, today);
    if (status === "done") {
      run += 1;
      rest = 0;
    } else if (status === "rest" && rest < MAX_REST_DAYS) {
      rest += 1;
    } else if (status !== "today") {
      run = 0;
      rest = 0;
    }
    best = Math.max(best, run);
  }
  return best;
}

/** 0 = nothing done, 1 = some, 2 = most, 3 = every task done. */
function levelOf(totals: DayTotals, day: string) {
  const t = totals.get(day);
  if (!t || !t.total || !t.done) return 0;
  const share = t.done / t.total;
  return share >= 1 ? 3 : share >= 0.5 ? 2 : 1;
}

/** Finished and planned tasks in a range. Today's open tasks don't count against you yet. */
function completionIn(totals: DayTotals, from: string, today: string) {
  const byWeekday = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  let done = 0;
  let total = 0;
  for (const day of daysBetween(from, today)) {
    const t = totals.get(day);
    if (!t || !t.total) continue;
    const counted = day === today && t.done < t.total ? t.done : t.total;
    if (!counted) continue;
    // Monday first.
    const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
    byWeekday[weekday].done += t.done;
    byWeekday[weekday].total += counted;
    done += t.done;
    total += counted;
  }
  return {
    done,
    total,
    overall: total ? done / total : null,
    byWeekday: byWeekday.map((d) => (d.total ? d.done / d.total : null)),
  };
}

type GoalRow = { _id: Types.ObjectId; title: string; timeframeMonths: number; createdAt: Date };

/** Each active goal: tasks done so far, which month of the plan, and whether recent work is on pace. */
async function goalsProgress(userId: Types.ObjectId, today: string) {
  const goals = await Goal.find({ userId, status: "active" }, { title: 1, timeframeMonths: 1, createdAt: 1 })
    .sort({ createdAt: 1 })
    .lean<GoalRow[]>();
  if (!goals.length) return [];
  const rows = await Task.aggregate<{ _id: Types.ObjectId; total: number; done: number; recentTotal: number; recentDone: number }>([
    { $match: { userId, goalId: { $in: goals.map((g) => g._id) }, day: { $lte: today } } },
    // Today's open tasks aren't due yet.
    { $match: { $or: [{ day: { $lt: today } }, { done: true }] } },
    {
      $group: {
        _id: "$goalId",
        total: { $sum: 1 },
        done: { $sum: { $cond: ["$done", 1, 0] } },
        recentTotal: { $sum: { $cond: [{ $gte: ["$day", addDays(today, -13)] }, 1, 0] } },
        recentDone: { $sum: { $cond: [{ $and: ["$done", { $gte: ["$day", addDays(today, -13)] }] }, 1, 0] } },
      },
    },
  ]);
  const byGoal = new Map(rows.map((r) => [String(r._id), r]));
  return goals.map((goal) => {
    const r = byGoal.get(String(goal._id));
    const startedDay = lagosDay(goal.createdAt);
    const months = goal.timeframeMonths || 1;
    const daysIn = Math.max(0, Math.round((Date.parse(today) - Date.parse(startedDay)) / 86_400_000));
    const monthNumber = Math.min(months, Math.floor(daysIn / 30) + 1);
    // Same rule as the Goals tab: finishing most of the last two weeks' tasks is ahead.
    const rate = r?.recentTotal ? r.recentDone / r.recentTotal : null;
    const status = rate === null ? "on-track" : rate >= 0.85 ? "ahead" : rate >= 0.6 ? "on-track" : "behind";
    return {
      id: String(goal._id),
      title: goal.title,
      status,
      doneTasks: r?.done ?? 0,
      totalTasks: r?.total ?? 0,
      monthNumber,
      totalMonths: months,
    };
  });
}

type ProgressRow = { itemId: Types.ObjectId; completedLessons?: string[]; page?: number };
type ItemRow = { _id: Types.ObjectId; type: string; pages?: number; lessons?: { key: string }[] };

/** Library items finished: every lesson of a course, or the last page of a book. */
export async function resourcesFinished(userId: Types.ObjectId, since: Date | null) {
  const rows = await LessonProgress.find({ userId, ...(since ? { updatedAt: { $gte: since } } : {}) }).lean<ProgressRow[]>();
  if (!rows.length) return 0;
  const items = await LibraryItem.find({ _id: { $in: rows.map((r) => r.itemId) } }, { type: 1, pages: 1, "lessons.key": 1 }).lean<ItemRow[]>();
  const byId = new Map(items.map((i) => [String(i._id), i]));
  return rows.filter((row) => {
    const item = byId.get(String(row.itemId));
    if (!item) return false;
    const lessons = item.lessons ?? [];
    if (lessons.length) return lessons.every((l) => (row.completedLessons ?? []).includes(l.key));
    return Boolean(item.pages && (row.page ?? 0) >= item.pages);
  }).length;
}

async function communityStats(userId: Types.ObjectId, since: Date | null, now: Date) {
  const created = since ? { createdAt: { $gte: since } } : {};
  const [cheersGiven, received, resources, mentorSessions] = await Promise.all([
    Message.countDocuments({ cheerUserIds: userId, deletedAt: null, ...created }),
    Message.aggregate<{ cheers: number }>([
      { $match: { authorId: userId, deletedAt: null, ...created } },
      { $group: { _id: null, cheers: { $sum: { $size: { $ifNull: ["$cheerUserIds", []] } } } } },
    ]),
    resourcesFinished(userId, since),
    MentorBooking.countDocuments({
      userId,
      status: "booked",
      endsAt: { $lte: now },
      ...(since ? { startsAt: { $gte: since } } : {}),
    }),
  ]);
  return { cheersGiven, cheersReceived: received[0]?.cheers ?? 0, resourcesFinished: resources, mentorSessions };
}

/**
 * Everything on the app's Growth screen, from the member's real tasks, goals,
 * cheers, Library progress and mentor calls. The score and streak use the same
 * rules as Home; the range only changes task completion and the community stats.
 */
export async function getGrowth(userId: Types.ObjectId | string, range: GrowthRange, now = new Date()) {
  const id = new Types.ObjectId(String(userId));
  const today = lagosDay(now);
  const first = await Task.findOne({ userId: id }, { day: 1 }).sort({ day: 1 }).lean<{ day: string }>();
  const firstDay = first?.day && first.day < today ? first.day : today;
  const from = range === "all" ? firstDay : addDays(today, -(RANGE_DAYS[range] - 1));
  // Enough history for the longest streak, last week's score and the range.
  const historyFrom = [firstDay, from, addDays(today, -400)].sort()[0];
  const totals = await totalsByDay(id, historyFrom, today);

  const parts = scorePartsAt(totals, today);
  const lastWeek = scorePartsAt(totals, addDays(today, -7)).score;
  const current = streakAt(totals, today);
  const since = range === "all" ? null : new Date(`${from}T00:00:00+01:00`);

  const [goals, community] = await Promise.all([goalsProgress(id, today), communityStats(id, since, now)]);

  return {
    range,
    from,
    today,
    score: parts.score,
    weeklyChange: parts.score - lastWeek,
    parts: [
      { key: "tasks", label: "Tasks finished, last 28 days", weight: 0.7, value: Math.round(parts.completion * 100) },
      { key: "streak", label: "Streak (full marks at 14 days)", weight: 0.3, value: Math.round(parts.streak * 100) },
    ],
    streaks: { current, longest: Math.max(current, longestStreak(totals, historyFrom, today)) },
    activity: daysBetween(addDays(today, -(ACTIVITY_DAYS - 1)), today).map((day) => ({ day, level: levelOf(totals, day) })),
    completion: completionIn(totals, from, today),
    goals,
    community,
  };
}

export type Growth = Awaited<ReturnType<typeof getGrowth>>;
