import type { Types } from "mongoose";
import { CallCreditGrant } from "../models/CallCreditGrant";
import { MentorBooking } from "../models/MentorBooking";
import { getCircleAccess } from "./circle";
import { lagosMonth } from "./lagos-time";

/** Every active member gets this many mentor-call credits each calendar month (Lagos). */
export const MONTHLY_CALL_CREDITS = 2;

type CreditUser = Parameters<typeof getCircleAccess>[0] & { _id: Types.ObjectId | string };

/**
 * This month's credits: the allowance (members only), plus or minus any grants
 * from the team, minus calls booked this month that weren't refunded. Nothing
 * needs resetting: a new month simply starts from the allowance again.
 */
export async function getCallCredits(user: CreditUser, now = new Date()) {
  const month = lagosMonth(now);
  const access = await getCircleAccess(user);
  const allowance = access.hasAccess ? MONTHLY_CALL_CREDITS : 0;

  const [grants, used] = await Promise.all([
    CallCreditGrant.aggregate<{ total: number }>([
      { $match: { userId: user._id, month } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    MentorBooking.aggregate<{ total: number }>([
      { $match: { userId: user._id, creditMonth: month, creditsRefunded: false } },
      { $group: { _id: null, total: { $sum: "$credits" } } },
    ]),
  ]);

  const granted = grants[0]?.total ?? 0;
  const spent = used[0]?.total ?? 0;
  return {
    month,
    allowance,
    granted,
    used: spent,
    available: Math.max(0, allowance + granted - spent),
  };
}
