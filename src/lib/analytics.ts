import { Types } from "mongoose";
import { addDays, lagosDay, mondayOf } from "./lagos-time";
import { streakAt, type DayTotals } from "./progress";
import { AppRefreshToken } from "../models/AppRefreshToken";
import { Membership } from "../models/Membership";
import { Order } from "../models/Order";
import { PointsEntry } from "../models/PointsEntry";
import { ProofSubmission } from "../models/ProofSubmission";
import { Task } from "../models/Task";
import { User } from "../models/User";

/**
 * The numbers on the coach portal's Analytics page. "Active" means the member
 * used the app (signed in or stayed signed in) or ticked a task in the window.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKS = 8;

async function activeIn(since: Date) {
  const [app, tasks] = await Promise.all([
    AppRefreshToken.distinct("userId", { createdAt: { $gte: since } }),
    Task.distinct("userId", { done: true, doneAt: { $gte: since } }),
  ]);
  const ids = new Set([...app, ...tasks].map(String));
  if (!ids.size) return 0;
  return User.countDocuments({ _id: { $in: [...ids] }, role: "student", deletedAt: null });
}

/** Members on a 7+ and 30+ day streak right now (looks back 60 days). */
async function streakCounts(today: string) {
  const from = addDays(today, -60);
  const rows = await Task.aggregate<{ _id: { u: Types.ObjectId; d: string }; total: number; done: number }>([
    { $match: { day: { $gte: from, $lte: today } } },
    { $group: { _id: { u: "$userId", d: "$day" }, total: { $sum: 1 }, done: { $sum: { $cond: ["$done", 1, 0] } } } },
  ]);
  const byUser = new Map<string, DayTotals>();
  for (const r of rows) {
    const key = String(r._id.u);
    if (!byUser.has(key)) byUser.set(key, new Map());
    byUser.get(key)!.set(r._id.d, { total: r.total, done: r.done });
  }
  let week = 0;
  let month = 0;
  for (const totals of byUser.values()) {
    const streak = streakAt(totals, today);
    if (streak >= 7) week += 1;
    if (streak >= 30) month += 1;
  }
  return { week, month };
}

/** Counts per Lagos week (Monday first), oldest to newest, for the last 8 weeks. */
function weekly(rows: { _id: string; count: number }[], today: string) {
  const thisWeek = mondayOf(today);
  const weeks = Array.from({ length: WEEKS }, (_, i) => addDays(thisWeek, -7 * (WEEKS - 1 - i)));
  const byWeek = new Map(rows.map((r) => [r._id, r.count]));
  return weeks.map((week) => ({ week, count: byWeek.get(week) ?? 0 }));
}

async function countByLagosWeek(model: typeof Task | typeof ProofSubmission, match: Record<string, unknown>, dateField: string, today: string) {
  const since = new Date(Date.parse(`${addDays(mondayOf(today), -7 * (WEEKS - 1))}T00:00:00+01:00`));
  const rows = await model.aggregate<{ _id: string; day: string }>([
    { $match: { ...match, [dateField]: { $gte: since } } },
    { $project: { day: { $dateToString: { format: "%Y-%m-%d", date: `$${dateField}`, timezone: "+01:00" } } } },
  ]);
  const counts = new Map<string, number>();
  for (const r of rows) {
    const week = mondayOf(r.day);
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  return weekly([...counts].map(([_id, count]) => ({ _id, count })), today);
}

const REVENUE_LABELS: Record<string, string> = {
  growth_circle: "Growth Circle membership",
  event: "Event tickets",
  library: "Library",
  product: "Merch",
};

/** Paid orders in the last 30 days, by what was bought, per currency. */
async function revenue(since: Date) {
  const orders = await Order.find({ status: "paid", paidAt: { $gte: since } }, { offer: 1, amount: 1, currency: 1, "items.type": 1 }).lean<
    { offer: string; amount: number; currency: string; items?: { type: string }[] }[]
  >();
  const rows = new Map<string, { label: string; orders: number; NGN: number; USD: number }>();
  for (const o of orders) {
    const key = o.offer === "catalogue" ? (o.items?.[0]?.type ?? "product") : o.offer;
    const label = REVENUE_LABELS[key] ?? "Consulting (audits and Brand Build)";
    const row = rows.get(label) ?? { label, orders: 0, NGN: 0, USD: 0 };
    row.orders += 1;
    row[o.currency === "USD" ? "USD" : "NGN"] += o.amount;
    rows.set(label, row);
  }
  const list = [...rows.values()].sort((a, b) => b.NGN - a.NGN || b.USD - a.USD);
  return {
    rows: list,
    totalNgn: list.reduce((s, r) => s + r.NGN, 0),
    totalUsd: list.reduce((s, r) => s + r.USD, 0),
    orders: orders.length,
  };
}

async function pointsFlow(since: Date) {
  const rows = await PointsEntry.aggregate<{ _id: string; total: number }>([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: "$reason", total: { $sum: "$amount" } } },
  ]);
  const by = new Map(rows.map((r) => [r._id, r.total]));
  const earned = rows.filter((r) => !["checkout", "checkout_returned", "adjustment"].includes(r._id)).reduce((s, r) => s + r.total, 0);
  // Spends less what came back; Math.max also avoids showing "-0".
  const spent = Math.max(0, -((by.get("checkout") ?? 0) + (by.get("checkout_returned") ?? 0)));
  const [held] = await User.aggregate<{ total: number }>([{ $match: { pointsBalance: { $gt: 0 } } }, { $group: { _id: null, total: { $sum: "$pointsBalance" } } }]);
  return { earned, spent, adjusted: by.get("adjustment") ?? 0, outstanding: held?.total ?? 0 };
}

export async function getAnalytics(now = new Date()) {
  const today = lagosDay(now);
  const since7 = new Date(now.getTime() - 7 * DAY_MS);
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const [members, active7, active30, paying, streaks, tasks, proofs, money, points] = await Promise.all([
    User.countDocuments({ role: "student", deletedAt: null }),
    activeIn(since7),
    activeIn(since30),
    Membership.countDocuments({ accessEndsAt: { $gt: now } }),
    streakCounts(today),
    countByLagosWeek(Task, { done: true }, "doneAt", today),
    countByLagosWeek(ProofSubmission, { status: "approved" }, "reviewedAt", today),
    revenue(since30),
    pointsFlow(since30),
  ]);
  return { members, active7, active30, paying, streaks, tasks, proofs, revenue: money, points };
}

export type Analytics = Awaited<ReturnType<typeof getAnalytics>>;
