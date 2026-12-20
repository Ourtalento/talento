import { Types } from "mongoose";
import { searchPeople } from "./broadcasts";
import { coachRouteError } from "./coach-route";
import { isLeadOrAdmin, requireCoach } from "./coaching";
import { fail } from "./http";
import { getPointsSummary, PointsError } from "./points";
import { User } from "../models/User";

/** The coach portal's Points page: only admins and the lead coach. */
export async function requirePointsAdmin() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) throw new PointsError("Only admins and the lead coach can manage points.", 403);
  return coach;
}

export function pointsRouteError(error: unknown) {
  if (error instanceof PointsError) return fail(error.message, error.status);
  return coachRouteError(error);
}

/** People matching a search, with their balances. */
export async function searchMembersWithPoints(q: string) {
  const people = await searchPeople(q);
  const balances = await User.find({ _id: { $in: people.map((p) => p.id) } }, { pointsBalance: 1 }).lean<{ _id: Types.ObjectId; pointsBalance?: number }[]>();
  const byId = new Map(balances.map((b) => [String(b._id), b.pointsBalance ?? 0]));
  return people.map((p) => ({ ...p, balance: byId.get(p.id) ?? 0 }));
}

/** One member's name, balance and recent history, for the portal. */
export async function memberPoints(userId: string) {
  if (!Types.ObjectId.isValid(userId)) return null;
  const user = await User.findOne({ _id: userId, deletedAt: null }, { firstName: 1, lastName: 1, email: 1 }).lean<{
    firstName: string;
    lastName: string;
    email: string;
  }>();
  if (!user) return null;
  const summary = await getPointsSummary(userId, { limit: 50 });
  return { id: userId, name: `${user.firstName} ${user.lastName}`.trim(), email: user.email, ...summary };
}
