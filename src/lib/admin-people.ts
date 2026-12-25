import { Types } from "mongoose";
import { anonymiseAccount } from "./account-deletion";
import { requireAccountPasskey } from "./account-passkey";
import { ONLINE_WINDOW_MS, isOnline } from "./account-security";
import { revokeAllAppSessions } from "./app-auth";
import { audit, type AuditActor } from "./audit";
import { withCircleAccess } from "./broadcasts";
import { sendAccountStatusEmail } from "./mailer";
import { TeamActionError } from "./showing-up-admin";
import { AppRefreshToken } from "../models/AppRefreshToken";
import { AuditLog } from "../models/AuditLog";
import { DeviceToken } from "../models/DeviceToken";
import { User } from "../models/User";

/**
 * Everything an admin does to people: the list of every account, suspending
 * and restoring, signing someone out everywhere, deleting an account, and the
 * sign-ins that are live right now.
 */

export const PEOPLE_PAGE_SIZE = 25;
const MAX_SCAN = 5000;

export type PeopleFilters = {
  q?: string;
  role?: string;
  plan?: string;
  status?: string;
  page?: number;
};

type PersonRow = {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  username?: string | null;
  communitySlug?: string | null;
  profileImageUrl?: string | null;
  isLeadCoach?: boolean | null;
  coachActive?: boolean | null;
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | null;
  subscriptionExpiresAt?: Date | null;
  emailVerified?: boolean | null;
  suspendedAt?: Date | null;
  suspendedReason?: string | null;
  deletedAt?: Date | null;
  lastSeenAt?: Date | null;
  createdAt: Date;
  announcementPrefs?: { push?: boolean | null; email?: boolean | null } | null;
};

const PERSON_FIELDS =
  "firstName lastName email role username communitySlug profileImageUrl isLeadCoach coachActive paymentStatus accessStatus accessEndDate subscriptionExpiresAt emailVerified suspendedAt suspendedReason deletedAt lastSeenAt createdAt announcementPrefs";

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function roleLabel(person: { role: string; isLeadCoach?: boolean | null }) {
  if (person.role === "admin") return "Admin";
  if (person.role === "coach") return person.isLeadCoach ? "Lead coach" : "Coach";
  if (person.role === "mentor") return "Mentor";
  if (person.role === "manager") return "Community manager";
  if (person.role === "support") return "Customer support";
  return "Member";
}

export function toAdminPerson(row: PersonRow, paid: boolean, now = Date.now()) {
  return {
    id: String(row._id),
    name: `${row.firstName} ${row.lastName}`.trim(),
    email: row.email,
    username: row.username ?? "",
    role: row.role,
    roleLabel: roleLabel(row),
    community: row.communitySlug ?? "",
    imageUrl: row.profileImageUrl ?? "",
    paid,
    emailVerified: Boolean(row.emailVerified),
    status: row.deletedAt ? "deleted" : row.suspendedAt ? "suspended" : "active",
    suspendedReason: row.suspendedReason ?? "",
    online: isOnline(row.lastSeenAt, now),
    lastSeenAt: row.lastSeenAt ? row.lastSeenAt.toISOString() : null,
    joinedAt: row.createdAt.toISOString(),
  };
}

export type AdminPerson = ReturnType<typeof toAdminPerson>;

/** One page of people, newest first, with search and filters. */
export async function listPeople(filters: PeopleFilters) {
  const query: Record<string, unknown> = {};
  const q = (filters.q ?? "").trim().slice(0, 80);
  if (q) {
    const pattern = new RegExp(escape(q.replace(/^@/, "")), "i");
    const parts = q.split(/\s+/).filter(Boolean);
    query.$or = [
      { email: pattern },
      { username: pattern },
      { firstName: pattern },
      { lastName: pattern },
      ...(parts.length > 1
        ? [{ firstName: new RegExp(`^${escape(parts[0])}`, "i"), lastName: new RegExp(`^${escape(parts.slice(1).join(" "))}`, "i") }]
        : []),
    ];
  }
  if (filters.role === "member") query.role = "student";
  else if (["coach", "mentor", "manager", "support", "admin"].includes(String(filters.role))) query.role = filters.role;

  if (filters.status === "suspended") query.suspendedAt = { $ne: null };
  else if (filters.status === "deleted") query.deletedAt = { $ne: null };
  else if (filters.status === "online") {
    query.lastSeenAt = { $gte: new Date(Date.now() - ONLINE_WINDOW_MS) };
    query.deletedAt = null;
  } else query.deletedAt = null;

  const rows = await User.find(query).select(PERSON_FIELDS).sort({ createdAt: -1 }).limit(MAX_SCAN).lean<PersonRow[]>();
  const paidIds = await withCircleAccess(rows);
  const plan = filters.plan === "paid" || filters.plan === "free" ? filters.plan : "";
  const filtered = plan ? rows.filter((row) => paidIds.has(String(row._id)) === (plan === "paid")) : rows;

  const pages = Math.max(1, Math.ceil(filtered.length / PEOPLE_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(filters.page ?? 1)), pages);
  const now = Date.now();
  const people = filtered
    .slice((page - 1) * PEOPLE_PAGE_SIZE, page * PEOPLE_PAGE_SIZE)
    .map((row) => toAdminPerson(row, paidIds.has(String(row._id)), now));
  return { people, total: filtered.length, page, pages };
}

/** The numbers at the top of the People page. */
export async function peopleStats(now = new Date()) {
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [total, online, activeToday, newThisWeek, suspended] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    User.countDocuments({ deletedAt: null, lastSeenAt: { $gte: new Date(now.getTime() - ONLINE_WINDOW_MS) } }),
    User.countDocuments({ deletedAt: null, lastSeenAt: { $gte: dayAgo } }),
    User.countDocuments({ deletedAt: null, createdAt: { $gte: weekAgo } }),
    User.countDocuments({ deletedAt: null, suspendedAt: { $ne: null } }),
  ]);
  return { total, online, activeToday, newThisWeek, suspended };
}

type Admin = NonNullable<AuditActor>;

async function findPerson(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Person not found.", 404);
  const user = await User.findById(id);
  if (!user || user.deletedAt) throw new TeamActionError("Person not found.", 404);
  return user;
}

function notYourself(admin: Admin, id: string, what: string) {
  if (String(admin._id) === id) throw new TeamActionError(`You can't ${what} your own account here.`, 400);
}

const nameOf = (user: { firstName: string; lastName: string; email: string }) =>
  `${user.firstName} ${user.lastName}`.trim() || user.email;

/** Emails the person about their account. A failed email never undoes the admin's action. */
function tellPerson(email: string, firstName: string, status: "suspended" | "restored" | "deleted", reason?: string) {
  return sendAccountStatusEmail({ email, firstName, status, reason }).catch((error) =>
    console.error(`Account ${status} email failed`, error)
  );
}

/** Stops someone signing in or using the app, and signs them out everywhere. */
export async function suspendPerson(admin: Admin, id: string, reason: unknown, passkey?: unknown) {
  notYourself(admin, id, "suspend");
  await requireAccountPasskey(admin, passkey, "suspend an account");
  const user = await findPerson(id);
  if (user.role === "admin") throw new TeamActionError("Remove their admin role first, in Admins and roles.", 400);
  if (user.suspendedAt) throw new TeamActionError("This account is already suspended.", 409);
  const why = String(reason ?? "").trim().slice(0, 300);
  user.suspendedAt = new Date();
  user.suspendedReason = why;
  user.sessionsRevokedAt = new Date();
  await user.save();
  await Promise.all([revokeAllAppSessions(user._id), DeviceToken.deleteMany({ userId: user._id })]);
  await audit({
    actor: admin,
    action: "people.suspend",
    category: "security",
    severity: "warning",
    summary: `Suspended ${nameOf(user)}${why ? `: ${why}` : ""}`,
    target: { type: "user", id: user._id },
  });
  await tellPerson(user.email, user.firstName, "suspended", why);
  return user;
}

export async function restorePerson(admin: Admin, id: string, passkey?: unknown) {
  await requireAccountPasskey(admin, passkey, "lift a suspension");
  const user = await findPerson(id);
  if (!user.suspendedAt) throw new TeamActionError("This account isn't suspended.", 409);
  user.suspendedAt = null;
  user.suspendedReason = "";
  await user.save();
  await audit({
    actor: admin,
    action: "people.restore",
    category: "security",
    summary: `Lifted the suspension on ${nameOf(user)}`,
    target: { type: "user", id: user._id },
  });
  await tellPerson(user.email, user.firstName, "restored");
  return user;
}

/** Ends every website and app sign-in of this person. They can sign in again. */
export async function signOutEverywhere(admin: Admin, id: string) {
  const user = await findPerson(id);
  user.sessionsRevokedAt = new Date();
  await user.save();
  await revokeAllAppSessions(user._id);
  await audit({
    actor: admin,
    action: "people.sign_out",
    category: "security",
    summary: `Signed ${nameOf(user)} out on every device`,
    target: { type: "user", id: user._id },
  });
  return user;
}

export async function deletePerson(admin: Admin, id: string, passkey: unknown) {
  notYourself(admin, id, "delete");
  await requireAccountPasskey(admin, passkey, "delete an account");
  const user = await findPerson(id);
  if (user.role === "admin") throw new TeamActionError("Remove their admin role first, in Admins and roles.", 400);
  const name = nameOf(user);
  const email = user.email;
  const firstName = user.firstName;
  await anonymiseAccount(user);
  await tellPerson(email, firstName, "deleted");
  await audit({
    actor: admin,
    action: "people.delete",
    category: "security",
    severity: "critical",
    summary: `Deleted the account of ${name} (${email})`,
    target: { type: "user", id: user._id },
  });
}

// ---------------------------------------------------------------- sessions

export type LiveSession = {
  id: string;
  userId: string;
  name: string;
  email: string;
  roleLabel: string;
  device: string;
  online: boolean;
  lastSeenAt: string | null;
  lastRefreshAt: string;
  expiresAt: string;
};

/** App sign-ins that still work, most recently used first. */
export async function listAppSessions(limit = 300): Promise<LiveSession[]> {
  const now = new Date();
  const tokens = await AppRefreshToken.find({ revokedAt: null, expiresAt: { $gt: now } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean<{ _id: Types.ObjectId; userId: Types.ObjectId; device?: string; createdAt: Date; expiresAt: Date }[]>();
  const users = await User.find({ _id: { $in: tokens.map((t) => t.userId) }, deletedAt: null })
    .select("firstName lastName email role isLeadCoach lastSeenAt")
    .lean<PersonRow[]>();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return tokens.flatMap((token) => {
    const user = byId.get(String(token.userId));
    if (!user) return [];
    return [
      {
        id: String(token._id),
        userId: String(user._id),
        name: nameOf(user),
        email: user.email,
        roleLabel: roleLabel(user),
        device: token.device || "Unknown phone",
        online: isOnline(user.lastSeenAt, now.getTime()),
        lastSeenAt: user.lastSeenAt ? user.lastSeenAt.toISOString() : null,
        lastRefreshAt: token.createdAt.toISOString(),
        expiresAt: token.expiresAt.toISOString(),
      },
    ];
  });
}

/** People the website or app saw in the last `minutes`, most recent first. */
export async function recentlyActive(minutes = 60) {
  const since = new Date(Date.now() - minutes * 60 * 1000);
  const rows = await User.find({ deletedAt: null, lastSeenAt: { $gte: since } })
    .select(PERSON_FIELDS)
    .sort({ lastSeenAt: -1 })
    .limit(300)
    .lean<PersonRow[]>();
  const paid = await withCircleAccess(rows);
  return rows.map((row) => toAdminPerson(row, paid.has(String(row._id))));
}

/** Ends one app sign-in. */
export async function revokeSession(admin: Admin, id: string) {
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Sign-in not found.", 404);
  const token = await AppRefreshToken.findOneAndUpdate({ _id: id, revokedAt: null }, { revokedAt: new Date() });
  if (!token) throw new TeamActionError("That sign-in has already ended.", 404);
  const user = await User.findById(token.userId).select("firstName lastName email").lean<PersonRow>();
  await audit({
    actor: admin,
    action: "people.end_session",
    category: "security",
    summary: `Ended an app sign-in of ${user ? nameOf(user) : "a member"}${token.device ? ` on ${token.device}` : ""}`,
    target: { type: "user", id: token.userId },
  });
}

// ---------------------------------------------------------------- one person

/** What the person drawer shows: their app sign-ins, phones and recent history. */
export async function personDetail(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new TeamActionError("Person not found.", 404);
  const row = await User.findById(id).select(PERSON_FIELDS).lean<PersonRow>();
  if (!row) throw new TeamActionError("Person not found.", 404);
  const now = new Date();
  const [paid, sessions, phones, history] = await Promise.all([
    withCircleAccess([row]),
    AppRefreshToken.find({ userId: row._id, revokedAt: null, expiresAt: { $gt: now } })
      .sort({ createdAt: -1 })
      .lean<{ _id: Types.ObjectId; device?: string; createdAt: Date }[]>(),
    DeviceToken.find({ userId: row._id }).lean<{ platform: string; lastSeenAt?: Date }[]>(),
    AuditLog.find({ $or: [{ actorId: row._id }, { targetType: "user", targetId: String(row._id) }] })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean<{ _id: Types.ObjectId; summary: string; severity: string; createdAt: Date; ip?: string }[]>(),
  ]);
  return {
    person: toAdminPerson(row, paid.has(String(row._id))),
    sessions: sessions.map((s) => ({ id: String(s._id), device: s.device || "Unknown phone", lastRefreshAt: s.createdAt.toISOString() })),
    phones: phones.map((p) => ({ platform: p.platform, lastSeenAt: p.lastSeenAt ? p.lastSeenAt.toISOString() : null })),
    history: history.map((h) => ({
      id: String(h._id),
      summary: h.summary,
      severity: h.severity,
      ip: h.ip ?? "",
      at: h.createdAt.toISOString(),
    })),
  };
}

export type PersonDetail = Awaited<ReturnType<typeof personDetail>>;
