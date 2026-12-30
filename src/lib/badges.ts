import { Types } from "mongoose";
import { Goal } from "../models/Goal";
import { MentorBooking } from "../models/MentorBooking";
import { Message } from "../models/Message";
import { Task } from "../models/Task";
import { WeeklyCheckIn } from "../models/WeeklyCheckIn";
import { resourcesFinished } from "./growth";
import { addDays, daysBetween, lagosDay } from "./lagos-time";
import { statusOf, totalsByDay } from "./progress";

/** Same rule as the live streak: more rest days in a row than this end it. */
const MAX_REST_DAYS = 7;

export const BADGE_IDS = [
  "first-commit",
  "streak-7",
  "first-call",
  "pod-player",
  "cheerleader",
  "streak-30",
  "bookworm",
  "goal-crusher",
  "early-bird",
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export type BadgeState = {
  id: BadgeId;
  earned: boolean;
  /** When it was earned, where we can tell. Cheers and finished resources carry no date. */
  earnedAt: string | null;
  progress: { done: number; total: number };
};

/** Levels go up with badges earned. `from` is the badge count that reaches the level. */
export const LEVELS = [
  { number: 1, name: "Getting started", from: 0 },
  { number: 2, name: "Showing up", from: 2 },
  { number: 3, name: "Consistent", from: 4 },
  { number: 4, name: "Unstoppable", from: 7 },
] as const;

export function levelFor(earned: number) {
  const index = LEVELS.reduce((at, level, i) => (earned >= level.from ? i : at), 0);
  const next = LEVELS[index + 1];
  return { number: LEVELS[index].number, name: LEVELS[index].name, nextAt: next ? next.from : null };
}

/** Longest streak so far, and the first day each target length was reached. */
export function streakMilestones(
  totals: Map<string, { total: number; done: number }>,
  from: string,
  today: string,
  targets: number[]
) {
  const reached = new Map<number, string>();
  let run = 0;
  let rest = 0;
  let best = 0;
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
    for (const target of targets) if (run >= target && !reached.has(target)) reached.set(target, day);
  }
  return { best, reached };
}

const iso = (date: Date | null | undefined) => (date ? new Date(date).toISOString() : null);

function badge(id: BadgeId, done: number, total: number, earnedAt: Date | string | null): BadgeState {
  const earned = done >= total;
  return {
    id,
    earned,
    earnedAt: earned ? (typeof earnedAt === "string" ? earnedAt : iso(earnedAt)) : null,
    progress: { done: Math.min(done, total), total },
  };
}

/**
 * Each badge from the member's own records: weekly commits they posted, task
 * streaks, mentor calls they had, Sunday check-ins, cheers they gave, Library
 * items finished, goals completed and tasks ticked before 8 AM (Lagos time).
 * Nothing is made up: a new member starts with none.
 */
export async function getBadges(userId: Types.ObjectId | string, now = new Date()) {
  const id = new Types.ObjectId(String(userId));
  const today = lagosDay(now);

  const first = await Task.findOne({ userId: id }, { day: 1 }).sort({ day: 1 }).lean<{ day: string }>();
  const from = first?.day && first.day < today ? first.day : today;
  const historyFrom = [from, addDays(today, -730)].sort().reverse()[0];

  const [totals, commit, calls, checkIns, cheers, finished, goals, early] = await Promise.all([
    totalsByDay(id, historyFrom, today),
    Message.findOne({ authorId: id, kind: "commit", deletedAt: null }, { createdAt: 1 })
      .sort({ createdAt: 1 })
      .lean<{ createdAt: Date }>(),
    MentorBooking.find(
      { userId: id, status: "booked", endsAt: { $lte: now }, outcome: { $ne: "no_show" } },
      { endsAt: 1 }
    )
      .sort({ endsAt: 1 })
      .limit(1)
      .lean<{ endsAt: Date }[]>(),
    WeeklyCheckIn.find({ userId: id }, { createdAt: 1 }).sort({ createdAt: 1 }).limit(4).lean<{ createdAt: Date }[]>(),
    Message.countDocuments({ cheerUserIds: id, deletedAt: null }),
    resourcesFinished(id, null),
    Goal.find({ userId: id, status: "completed" }, { updatedAt: 1 })
      .sort({ updatedAt: 1 })
      .limit(1)
      .lean<{ updatedAt: Date }[]>(),
    Task.aggregate<{ doneAt: Date }>([
      { $match: { userId: id, done: true, doneAt: { $ne: null } } },
      { $match: { $expr: { $lt: [{ $hour: { date: "$doneAt", timezone: "Africa/Lagos" } }, 8] } } },
      { $sort: { doneAt: 1 } },
      { $limit: 10 },
      { $project: { doneAt: 1 } },
    ]),
  ]);

  const streaks = streakMilestones(totals, historyFrom, today, [7, 30]);
  const streakDay = (target: number) => {
    const day = streaks.reached.get(target);
    return day ? `${day}T12:00:00.000Z` : null;
  };

  const list: BadgeState[] = [
    badge("first-commit", commit ? 1 : 0, 1, commit?.createdAt ?? null),
    badge("streak-7", streaks.best, 7, streakDay(7)),
    badge("first-call", calls.length, 1, calls[0]?.endsAt ?? null),
    badge("pod-player", checkIns.length, 4, checkIns[3]?.createdAt ?? null),
    badge("cheerleader", cheers, 25, null),
    badge("streak-30", streaks.best, 30, streakDay(30)),
    badge("bookworm", finished, 5, null),
    badge("goal-crusher", goals.length, 1, goals[0]?.updatedAt ?? null),
    badge("early-bird", early.length, 10, early[9]?.doneAt ?? null),
  ];
  const earned = list.filter((b) => b.earned).length;
  return { badges: list, earned, total: list.length, level: levelFor(earned) };
}

export type Badges = Awaited<ReturnType<typeof getBadges>>;
