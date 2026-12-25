import { Types } from "mongoose";
import { PointsEntry } from "../models/PointsEntry";
import { Task } from "../models/Task";
import { User } from "../models/User";
import { addDays, lagosDay } from "./lagos-time";
import { scorePartsAt, streakAt, type DayTotals } from "./progress";

/**
 * The team's leaderboard: who is showing up most.
 *
 * Leader score (0–100) = 70% growth score + 30% points.
 * - Growth score: the member's live score, the same one the app shows on Home
 *   (tasks finished in the last 28 days, plus their streak).
 * - Points: Growth points earned in the chosen period, as a share of the top
 *   earner's (the top earner gets 100). Refunded checkout points don't count.
 * Ties go to the higher growth score, then more points, then the longer streak.
 */

export const LEADERBOARD_PERIODS = ["7d", "30d", "90d", "all"] as const;
export type LeaderboardPeriod = (typeof LEADERBOARD_PERIODS)[number];
export const LEADERBOARD_SORTS = ["overall", "score", "points"] as const;
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number];

const PERIOD_DAYS: Record<Exclude<LeaderboardPeriod, "all">, number> = { "7d": 7, "30d": 30, "90d": 90 };
/** Task history read for the score and streaks (streaks longer than this show as this). */
const HISTORY_DAYS = 120;
const SCORE_WEIGHT = 0.7;
const POINTS_WEIGHT = 0.3;

export type LeaderRow = {
  rank: number;
  id: string;
  name: string;
  email: string;
  imageUrl: string;
  growthScore: number;
  weeklyChange: number;
  streak: number;
  points: number;
  balance: number;
  leaderScore: number;
};

export function leaderScore(growthScore: number, points: number, topPoints: number) {
  const pointsScore = topPoints > 0 ? (100 * points) / topPoints : 0;
  return Math.round(SCORE_WEIGHT * growthScore + POINTS_WEIGHT * pointsScore);
}

export async function getLeaderboard(
  { period = "30d", sort = "overall", limit = 200 }: { period?: LeaderboardPeriod; sort?: LeaderboardSort; limit?: number } = {},
  now = new Date()
) {
  const today = lagosDay(now);
  const historyFrom = addDays(today, -(HISTORY_DAYS - 1));
  const since = period === "all" ? null : new Date(`${addDays(today, -(PERIOD_DAYS[period] - 1))}T00:00:00+01:00`);

  const [taskRows, pointRows] = await Promise.all([
    Task.aggregate<{ _id: { userId: Types.ObjectId; day: string }; total: number; done: number }>([
      { $match: { day: { $gte: historyFrom, $lte: today } } },
      { $group: { _id: { userId: "$userId", day: "$day" }, total: { $sum: 1 }, done: { $sum: { $cond: ["$done", 1, 0] } } } },
    ]),
    PointsEntry.aggregate<{ _id: Types.ObjectId; points: number }>([
      { $match: { amount: { $gt: 0 }, reason: { $ne: "checkout_returned" }, ...(since ? { createdAt: { $gte: since } } : {}) } },
      { $group: { _id: "$userId", points: { $sum: "$amount" } } },
    ]),
  ]);

  const totalsByUser = new Map<string, DayTotals>();
  for (const r of taskRows) {
    const key = String(r._id.userId);
    if (!totalsByUser.has(key)) totalsByUser.set(key, new Map());
    totalsByUser.get(key)!.set(r._id.day, { total: r.total, done: r.done });
  }
  const pointsByUser = new Map(pointRows.map((r) => [String(r._id), r.points]));

  const ids = [...new Set([...totalsByUser.keys(), ...pointsByUser.keys()])];
  const people = await User.find(
    { _id: { $in: ids.map((id) => new Types.ObjectId(id)) }, role: "student", deletedAt: null },
    { firstName: 1, lastName: 1, email: 1, imageUrl: 1, pointsBalance: 1 }
  ).lean<{ _id: Types.ObjectId; firstName?: string; lastName?: string; email?: string; imageUrl?: string; pointsBalance?: number }[]>();

  const topPoints = Math.max(0, ...people.map((p) => pointsByUser.get(String(p._id)) ?? 0));
  const rows = people.map((p) => {
    const id = String(p._id);
    const totals = totalsByUser.get(id) ?? new Map();
    const parts = scorePartsAt(totals, today);
    const points = pointsByUser.get(id) ?? 0;
    return {
      rank: 0,
      id,
      name: [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || "Member",
      email: p.email ?? "",
      imageUrl: p.imageUrl ?? "",
      growthScore: parts.score,
      weeklyChange: parts.score - scorePartsAt(totals, addDays(today, -7)).score,
      streak: streakAt(totals, today),
      points,
      balance: p.pointsBalance ?? 0,
      leaderScore: leaderScore(parts.score, points, topPoints),
    };
  });

  const primary: Record<LeaderboardSort, (r: LeaderRow) => number> = {
    overall: (r) => r.leaderScore,
    score: (r) => r.growthScore,
    points: (r) => r.points,
  };
  rows.sort(
    (a, b) =>
      primary[sort](b) - primary[sort](a) ||
      b.growthScore - a.growthScore ||
      b.points - a.points ||
      b.streak - a.streak ||
      a.name.localeCompare(b.name)
  );
  // Equal on the ranking measure share a rank (1, 2, 2, 4).
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    r.rank = prev && primary[sort](prev) === primary[sort](r) ? prev.rank : i + 1;
  });

  const active = rows.filter((r) => r.growthScore > 0 || r.points > 0);
  return {
    period,
    sort,
    today,
    topPoints,
    counted: rows.length,
    active: active.length,
    averageScore: rows.length ? Math.round(rows.reduce((s, r) => s + r.growthScore, 0) / rows.length) : 0,
    rows: rows.slice(0, limit),
  };
}
