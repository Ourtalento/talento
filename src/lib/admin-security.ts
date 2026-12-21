import { Types } from "mongoose";
import { AUDIT_CATEGORIES, AUDIT_SEVERITIES, AuditLog } from "../models/AuditLog";
import { User } from "../models/User";

/** Reading the audit log, and the security summary built from it. */

export const AUDIT_PAGE_SIZE = 50;

type AuditRow = {
  _id: Types.ObjectId;
  actorId?: Types.ObjectId | null;
  actorName?: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  category: string;
  severity: string;
  summary: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
};

/** A short device name from a user agent: "iPhone app", "Chrome on Mac". */
export function deviceFromUserAgent(ua = "") {
  if (!ua) return "";
  if (/okhttp|Expo|ourtalento/i.test(ua) && /android/i.test(ua)) return "Android app";
  if (/okhttp/i.test(ua)) return "Android app";
  if (/CFNetwork|Darwin/i.test(ua)) return "iPhone app";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "Mac"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

export function toAuditEntry(row: AuditRow) {
  return {
    id: String(row._id),
    at: row.createdAt.toISOString(),
    actorId: row.actorId ? String(row.actorId) : "",
    actor: row.actorName || row.actorEmail || "",
    actorEmail: row.actorEmail ?? "",
    actorRole: row.actorRole ?? "",
    action: row.action,
    category: row.category,
    severity: row.severity,
    summary: row.summary,
    target: row.targetType ? `${row.targetType}:${row.targetId ?? ""}` : "",
    ip: row.ip ?? "",
    device: deviceFromUserAgent(row.userAgent),
  };
}

export type AuditEntry = ReturnType<typeof toAuditEntry>;

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type AuditFilters = { q?: string; category?: string; severity?: string; page?: number; days?: number };

export async function listAudit(filters: AuditFilters) {
  const query: Record<string, unknown> = {};
  if ((AUDIT_CATEGORIES as readonly string[]).includes(filters.category ?? "")) query.category = filters.category;
  if ((AUDIT_SEVERITIES as readonly string[]).includes(filters.severity ?? "")) query.severity = filters.severity;
  const q = (filters.q ?? "").trim().slice(0, 80);
  if (q) {
    const pattern = new RegExp(escape(q), "i");
    query.$or = [{ summary: pattern }, { actorEmail: pattern }, { actorName: pattern }, { ip: pattern }, { action: pattern }];
  }
  if (filters.days && filters.days > 0) query.createdAt = { $gte: new Date(Date.now() - filters.days * 24 * 60 * 60 * 1000) };

  const total = await AuditLog.countDocuments(query);
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(filters.page ?? 1)), pages);
  const rows = await AuditLog.find(query)
    .sort({ createdAt: -1 })
    .skip((page - 1) * AUDIT_PAGE_SIZE)
    .limit(AUDIT_PAGE_SIZE)
    .lean<AuditRow[]>();
  return { entries: rows.map(toAuditEntry), total, page, pages };
}

/** The Security page: sign-in health, risky changes and suspended accounts. */
export async function securityOverview(now = new Date()) {
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [signIns, failed, failedAdmin, byEmail, byIp, risky, suspended, admins, coaches] = await Promise.all([
    AuditLog.countDocuments({ action: "auth.login", createdAt: { $gte: dayAgo } }),
    AuditLog.countDocuments({ action: "auth.login_failed", createdAt: { $gte: dayAgo } }),
    AuditLog.countDocuments({ action: "auth.login_failed", "meta.surface": "admin", createdAt: { $gte: weekAgo } }),
    AuditLog.aggregate<{ _id: string; n: number; last: Date }>([
      { $match: { action: "auth.login_failed", createdAt: { $gte: dayAgo } } },
      { $group: { _id: "$meta.email", n: { $sum: 1 }, last: { $max: "$createdAt" } } },
      { $sort: { n: -1 } },
      { $limit: 8 },
    ]),
    AuditLog.aggregate<{ _id: string; n: number; last: Date }>([
      { $match: { action: "auth.login_failed", createdAt: { $gte: dayAgo }, ip: { $ne: "" } } },
      { $group: { _id: "$ip", n: { $sum: 1 }, last: { $max: "$createdAt" } } },
      { $sort: { n: -1 } },
      { $limit: 8 },
    ]),
    AuditLog.find({ severity: { $in: ["warning", "critical"] }, createdAt: { $gte: weekAgo } })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean<AuditRow[]>(),
    User.find({ deletedAt: null, suspendedAt: { $ne: null } })
      .select("firstName lastName email suspendedAt suspendedReason")
      .sort({ suspendedAt: -1 })
      .limit(50)
      .lean<{ _id: Types.ObjectId; firstName: string; lastName: string; email: string; suspendedAt: Date; suspendedReason?: string }[]>(),
    User.find({ role: "admin", deletedAt: null })
      .select("firstName lastName email lastSeenAt createdAt")
      .sort({ createdAt: 1 })
      .lean<{ _id: Types.ObjectId; firstName: string; lastName: string; email: string; lastSeenAt?: Date | null; createdAt: Date }[]>(),
    User.countDocuments({ role: "coach", deletedAt: null, coachActive: { $ne: false } }),
  ]);

  return {
    signIns,
    failed,
    failedAdmin,
    coaches,
    failedByEmail: byEmail.map((r) => ({ email: r._id || "(empty)", attempts: r.n, last: r.last.toISOString() })),
    failedByIp: byIp.map((r) => ({ ip: r._id, attempts: r.n, last: r.last.toISOString() })),
    risky: risky.map(toAuditEntry),
    suspended: suspended.map((u) => ({
      id: String(u._id),
      name: `${u.firstName} ${u.lastName}`.trim(),
      email: u.email,
      since: u.suspendedAt.toISOString(),
      reason: u.suspendedReason ?? "",
    })),
    admins: admins.map((a) => ({
      id: String(a._id),
      name: `${a.firstName} ${a.lastName}`.trim(),
      email: a.email,
      lastSeenAt: a.lastSeenAt ? a.lastSeenAt.toISOString() : null,
      since: a.createdAt.toISOString(),
    })),
  };
}

export type SecurityOverview = Awaited<ReturnType<typeof securityOverview>>;
