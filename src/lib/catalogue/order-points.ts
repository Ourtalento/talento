import mongoose, { Types } from "mongoose";
import { CatalogueError } from "./common";
import { maxPointsFor, nairaForPoints, PointsError, POINTS_STEP, returnPointsInSession, spendPointsInSession } from "../points";
import { Order } from "../../models/Order";
import { User } from "../../models/User";

/**
 * Growth points on a catalogue order. Points come off after any promo code,
 * in steps of 100 (₦500 each), up to half of what's left. They're taken in
 * the same transaction that saves the order, and given back if the order
 * fails, its hold runs out, or it's refunded.
 */

export type PointsChoice = { points: number; discount: number; balance: number; max: number };

/** Checks the points someone wants to use against the price and their balance. */
export async function choosePoints(userId: string, kind: "merch" | "event" | "library", price: number, input: unknown): Promise<PointsChoice> {
  const wanted = input === undefined || input === null || input === "" ? 0 : Number(input);
  const user = await User.findById(userId, { pointsBalance: 1 }).lean<{ pointsBalance?: number }>();
  const balance = user?.pointsBalance ?? 0;
  const max = kind === "event" ? 0 : Math.min(maxPointsFor(price), Math.floor(balance / POINTS_STEP) * POINTS_STEP);
  if (!wanted) return { points: 0, discount: 0, balance, max };
  if (kind === "event") throw new CatalogueError("Points can’t be used on event tickets.");
  if (!Number.isInteger(wanted) || wanted < 0 || wanted % POINTS_STEP) throw new CatalogueError(`Use points in steps of ${POINTS_STEP}.`);
  if (wanted > maxPointsFor(price)) throw new CatalogueError("Points can cover up to half the price.");
  if (wanted > balance) throw new CatalogueError("You don’t have that many points.", 409);
  return { points: wanted, discount: nairaForPoints(wanted), balance, max };
}

type Session = mongoose.ClientSession;

/** Inside the order's transaction: takes the points and marks them held by the order. */
export async function holdOrderPoints(session: Session, userId: string, orderId: Types.ObjectId, points: number) {
  try {
    await spendPointsInSession(session, userId, points, orderId, 1);
  } catch (error) {
    // Spent elsewhere since the quote (another order at the same moment).
    if (error instanceof PointsError) throw new CatalogueError(error.message, error.status);
    throw error;
  }
}

/** Gives an order's points back, once. Safe to call from any failure path. */
export async function returnOrderPoints(orderId: unknown, note: string) {
  const order = await Order.findOne({ _id: orderId, pointsHeld: true }, { userId: 1, pointsUsed: 1, pointsCycle: 1 }).lean<{
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    pointsUsed: number;
    pointsCycle: number;
  }>();
  if (!order?.pointsUsed) return false;
  try {
    return await mongoose.connection.transaction(async (session) => {
      const released = await Order.updateOne({ _id: order._id, pointsHeld: true }, { $set: { pointsHeld: false } }, { session });
      if (!released.modifiedCount) return false;
      await returnPointsInSession(session, order.userId, order.pointsUsed, order._id, order.pointsCycle, note);
      return true;
    });
  } catch (error) {
    // Already returned for this spend (duplicate key) or a hiccup: never double-credit.
    console.error("Returning order points failed", String(order._id), error);
    return false;
  }
}

/**
 * A payment landed on an order whose points were already given back (it had
 * failed or its hold ran out). Take them again if the balance allows; if not,
 * the order still counts, since they paid, and the gap is noted for the team.
 */
export async function retakeOrderPoints(orderId: unknown) {
  const order = await Order.findOne({ _id: orderId, pointsHeld: false, pointsUsed: { $gt: 0 } }, { userId: 1, pointsUsed: 1, pointsCycle: 1 }).lean<{
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    pointsUsed: number;
    pointsCycle: number;
  }>();
  if (!order) return { retaken: false, short: false };
  try {
    await mongoose.connection.transaction(async (session) => {
      const cycle = (order.pointsCycle ?? 1) + 1;
      const claimed = await Order.updateOne(
        { _id: order._id, pointsHeld: false },
        { $set: { pointsHeld: true, pointsCycle: cycle, pointsShortfall: 0 } },
        { session }
      );
      if (!claimed.modifiedCount) return;
      await spendPointsInSession(session, order.userId, order.pointsUsed, order._id, cycle);
    });
    return { retaken: true, short: false };
  } catch (error) {
    await Order.updateOne({ _id: order._id }, { $set: { pointsShortfall: order.pointsUsed } });
    console.error("Order paid late but the points were spent meanwhile", String(order._id), error);
    return { retaken: false, short: true };
  }
}
