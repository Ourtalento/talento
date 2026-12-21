import { Types } from "mongoose";
import { User } from "../models/User";

/**
 * Account-level security shared by the website and the app: suspended
 * accounts, "sign out everywhere", and when we last saw someone.
 */

export const SUSPENDED_MESSAGE = "This account is suspended. Write to support@ourtalento.com if you think this is a mistake.";

/** How often lastSeenAt is written for one person. */
const SEEN_EVERY_MS = 3 * 60 * 1000;
/** Seen this recently counts as online now. */
export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

type SecurityFields = {
  _id: Types.ObjectId | string;
  deletedAt?: Date | null;
  suspendedAt?: Date | null;
  sessionsRevokedAt?: Date | null;
};

/**
 * Whether a session issued at `issuedAt` (seconds, the JWT "iat") still
 * counts for this person.
 */
export function sessionStillValid(user: SecurityFields, issuedAt?: number) {
  if (user.deletedAt || user.suspendedAt) return false;
  if (user.sessionsRevokedAt && issuedAt !== undefined) {
    // iat has whole seconds; a session from the same second as the sign-out ends too.
    return issuedAt * 1000 > user.sessionsRevokedAt.getTime() + 999;
  }
  return true;
}

/** Marks the person as seen now, at most once every few minutes. */
export async function touchLastSeen(user: { _id: Types.ObjectId | string; lastSeenAt?: Date | null }, now = new Date()) {
  if (user.lastSeenAt && now.getTime() - user.lastSeenAt.getTime() < SEEN_EVERY_MS) return;
  try {
    await User.updateOne(
      { _id: user._id, $or: [{ lastSeenAt: null }, { lastSeenAt: { $lt: new Date(now.getTime() - SEEN_EVERY_MS) } }] },
      { $set: { lastSeenAt: now } }
    );
  } catch (error) {
    console.error("Failed to update last seen", error);
  }
}

export function isOnline(lastSeenAt: Date | null | undefined, now = Date.now()) {
  return Boolean(lastSeenAt && now - lastSeenAt.getTime() < ONLINE_WINDOW_MS);
}
