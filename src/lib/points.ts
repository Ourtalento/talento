import mongoose, { Types, type ClientSession } from "mongoose";
import { lagosDay } from "./lagos-time";
import { PointsDay } from "../models/PointsDay";
import { PointsEntry, type PointsReason } from "../models/PointsEntry";
import { User } from "../models/User";

/**
 * Growth points. A discount, never money: earned only for things the server
 * can check, spent only on Library items and merch, and never cashed out or
 * passed to someone else. Every gain or spend is one PointsEntry; the
 * balance on the user is their sum and can't go below zero.
 */

export const POINTS_FOR = {
  tasks_day: 5,
  proof_approved: 5,
  streak_7: 20,
  streak_30: 50,
  sunday_check_in: 10,
  class_attended: 15,
  event_attended: 25,
} as const satisfies Partial<Record<PointsReason, number>>;

export type EarningReason = keyof typeof POINTS_FOR;

/** Most a person can earn in one Lagos day, whatever happens. */
export const DAILY_POINTS_CAP = 40;
/** Points are spent in steps of 100; each step is ₦500 off. */
export const POINTS_STEP = 100;
export const NAIRA_PER_STEP = 500;
/** Points cover at most this share of an item's price. */
export const MAX_POINTS_SHARE = 0.5;

export const POINTS_LABELS: Record<PointsReason, string> = {
  tasks_day: "Finished every task for the day",
  proof_approved: "Proof approved",
  streak_7: "7 days in a row",
  streak_30: "30 days in a row",
  sunday_check_in: "Sunday check-in",
  class_attended: "Joined a live class",
  event_attended: "Checked in at an event",
  checkout: "Spent at checkout",
  checkout_returned: "Returned from an order",
  adjustment: "Adjusted by the team",
};

export class PointsError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

type Id = Types.ObjectId | string;

export const nairaForPoints = (points: number) => (points / POINTS_STEP) * NAIRA_PER_STEP;

/** The most points that can go towards a price (half of it, in whole steps). */
export function maxPointsFor(price: number) {
  return Math.floor((price * MAX_POINTS_SHARE) / NAIRA_PER_STEP) * POINTS_STEP;
}

function isDuplicateKey(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code: number }).code === 11000);
}

/**
 * Gives points for an action the server has just checked. `key` names the
 * action (e.g. "proof:<id>"), so it never pays twice. The daily cap is
 * applied here. Never throws: a points hiccup must not break the action.
 */
export async function awardPoints(userId: Id, reason: EarningReason, key: string, now = new Date()) {
  const amount = POINTS_FOR[reason];
  const day = lagosDay(now);
  try {
    if (await PointsEntry.exists({ userId, key })) return { awarded: 0, duplicate: true };

    // Reserve against the daily cap first, atomically, then give back what's over.
    const row = await PointsDay.findOneAndUpdate({ userId, day }, { $inc: { earned: amount } }, { upsert: true, new: true }).lean<{ earned: number }>();
    const over = Math.max(0, Math.min(amount, (row?.earned ?? amount) - DAILY_POINTS_CAP));
    if (over) await PointsDay.updateOne({ userId, day }, { $inc: { earned: -over } });
    const granted = amount - over;

    try {
      await mongoose.connection.transaction(async (session) => {
        await PointsEntry.create(
          [{ userId, amount: granted, reason, key, day, note: granted < amount ? "Daily limit reached" : "" }],
          { session }
        );
        if (granted) await User.updateOne({ _id: userId }, { $inc: { pointsBalance: granted } }, { session });
      });
    } catch (error) {
      // Lost a race for the same action: undo the cap reservation.
      if (granted) await PointsDay.updateOne({ userId, day }, { $inc: { earned: -granted } });
      if (isDuplicateKey(error)) return { awarded: 0, duplicate: true };
      throw error;
    }
    return { awarded: granted, duplicate: false };
  } catch (error) {
    console.error("Awarding points failed", reason, key, error);
    return { awarded: 0, duplicate: false };
  }
}

/**
 * Takes points for an order, inside the caller's transaction. Fails if the
 * balance is too low, so it can never go below zero.
 */
export async function spendPointsInSession(session: ClientSession, userId: Id, points: number, orderId: Id, cycle: number, now = new Date()) {
  const taken = await User.updateOne({ _id: userId, pointsBalance: { $gte: points } }, { $inc: { pointsBalance: -points } }, { session });
  if (!taken.modifiedCount) throw new PointsError("You don’t have that many points any more.", 409);
  await PointsEntry.create(
    [{ userId, amount: -points, reason: "checkout", key: `order:${orderId}:${cycle}:spent`, day: lagosDay(now), orderId }],
    { session }
  );
}

/** Gives back an order's points, once per spend. */
export async function returnPointsInSession(session: ClientSession, userId: Id, points: number, orderId: Id, cycle: number, note: string, now = new Date()) {
  await User.updateOne({ _id: userId }, { $inc: { pointsBalance: points } }, { session });
  await PointsEntry.create(
    [{ userId, amount: points, reason: "checkout_returned", key: `order:${orderId}:${cycle}:returned`, day: lagosDay(now), orderId, note }],
    { session }
  );
}

/** A manual change by an admin or the lead coach, always with a reason. */
export async function adjustPoints(by: Id, userId: string, amountInput: unknown, noteInput: unknown) {
  const amount = Number(amountInput);
  const note = String(noteInput ?? "").trim().slice(0, 300);
  if (!Number.isInteger(amount) || amount === 0) throw new PointsError("Enter a whole number of points, more or less than zero.");
  if (Math.abs(amount) > 100000) throw new PointsError("That's too many points at once.");
  if (!note) throw new PointsError("Say why you're changing the balance.");
  if (!Types.ObjectId.isValid(userId)) throw new PointsError("Member not found.", 404);
  if (!(await User.exists({ _id: userId, deletedAt: null }))) throw new PointsError("Member not found.", 404);

  await mongoose.connection.transaction(async (session) => {
    const filter = amount < 0 ? { _id: userId, pointsBalance: { $gte: -amount } } : { _id: userId };
    const changed = await User.updateOne(filter, { $inc: { pointsBalance: amount } }, { session });
    if (!changed.modifiedCount) throw new PointsError("That would take the balance below zero.", 409);
    await PointsEntry.create(
      [{ userId, amount, reason: "adjustment", key: `adjust:${new Types.ObjectId()}`, day: lagosDay(), note, by }],
      { session }
    );
  });
  return getPointsSummary(userId);
}

type EntryRow = { _id: Types.ObjectId; amount: number; reason: PointsReason; note?: string; createdAt: Date; orderId?: Types.ObjectId | null };

export function toAppPointsEntry(row: EntryRow) {
  return {
    id: String(row._id),
    amount: row.amount,
    reason: row.reason,
    label: POINTS_LABELS[row.reason],
    note: row.note ?? "",
    createdAt: row.createdAt,
  };
}

/** Balance, what's left to earn today, and recent history (newest first). */
export async function getPointsSummary(userId: Id, { before = "", limit = 30 } = {}) {
  const filter: Record<string, unknown> = { userId };
  if (before && Types.ObjectId.isValid(before)) filter._id = { $lt: new Types.ObjectId(before) };
  const size = Math.min(Math.max(1, Math.floor(limit) || 30), 100);
  const [user, today, rows] = await Promise.all([
    User.findById(userId, { pointsBalance: 1 }).lean<{ pointsBalance?: number }>(),
    PointsDay.findOne({ userId, day: lagosDay() }).lean<{ earned: number }>(),
    PointsEntry.find(filter).sort({ _id: -1 }).limit(size + 1).lean<EntryRow[]>(),
  ]);
  const page = rows.slice(0, size);
  return {
    balance: user?.pointsBalance ?? 0,
    earnedToday: today?.earned ?? 0,
    dailyCap: DAILY_POINTS_CAP,
    nairaPerStep: NAIRA_PER_STEP,
    step: POINTS_STEP,
    entries: page.map(toAppPointsEntry),
    nextCursor: rows.length > size ? String(page[page.length - 1]._id) : null,
  };
}

/** The earning table, for the app and the portal. */
export function earningRules() {
  return (Object.keys(POINTS_FOR) as EarningReason[]).map((reason) => ({ reason, label: POINTS_LABELS[reason], points: POINTS_FOR[reason] }));
}
