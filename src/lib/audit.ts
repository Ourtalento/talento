import { headers } from "next/headers";
import { Types } from "mongoose";
import { AuditLog, type AuditCategory, type AuditSeverity } from "../models/AuditLog";

/**
 * The audit log: who did what, and every sign-in. Writing to it never breaks
 * the action being logged; a failure is only reported in the server log.
 */

export type AuditActor = {
  _id: Types.ObjectId | string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  role?: string | null;
} | null;

export type AuditInput = {
  actor: AuditActor;
  action: string;
  category: AuditCategory;
  summary: string;
  severity?: AuditSeverity;
  target?: { type: string; id: unknown };
  meta?: Record<string, unknown>;
  /** Pass the request when there is one; otherwise the current request's headers are used. */
  request?: Request;
};

async function requestDetails(request?: Request) {
  try {
    const source = request?.headers ?? (await headers());
    const forwarded = source.get("x-forwarded-for") ?? "";
    return {
      ip: (forwarded.split(",")[0] || source.get("x-real-ip") || "").trim().slice(0, 64),
      userAgent: (source.get("user-agent") ?? "").slice(0, 300),
    };
  } catch {
    // Outside a request (scripts, tests): nothing to record.
    return { ip: "", userAgent: "" };
  }
}

export async function audit(input: AuditInput) {
  try {
    const { ip, userAgent } = await requestDetails(input.request);
    const actor = input.actor;
    await AuditLog.create({
      actorId: actor?._id ?? null,
      actorName: actor ? `${actor.firstName ?? ""} ${actor.lastName ?? ""}`.trim() : "",
      actorEmail: actor?.email ?? "",
      actorRole: actor?.role ?? "",
      action: input.action,
      category: input.category,
      severity: input.severity ?? "info",
      summary: input.summary.slice(0, 500),
      targetType: input.target?.type ?? "",
      targetId: input.target ? String(input.target.id) : "",
      ip,
      userAgent,
      meta: input.meta ?? null,
    });
  } catch (error) {
    console.error("Audit log write failed", error);
  }
}

export type SignInSurface = "website" | "admin" | "coach" | "app";

const SURFACE_NAMES: Record<SignInSurface, string> = {
  website: "the website",
  admin: "the admin dashboard",
  coach: "the coach portal",
  app: "the app",
};

/** Records a sign-in, or a failed attempt with the reason. */
export function recordSignIn(input: {
  surface: SignInSurface;
  email: string;
  user?: AuditActor;
  ok: boolean;
  reason?: string;
  request?: Request;
}) {
  const where = SURFACE_NAMES[input.surface];
  return audit({
    actor: input.user ?? null,
    action: input.ok ? "auth.login" : "auth.login_failed",
    category: "auth",
    severity: input.ok ? "info" : input.surface === "admin" ? "critical" : "warning",
    summary: input.ok ? `Signed in to ${where}` : `Failed sign-in to ${where} as ${input.email || "an empty email"}: ${input.reason ?? "wrong details"}`,
    target: input.user ? { type: "user", id: input.user._id } : undefined,
    meta: { surface: input.surface, email: input.email },
    request: input.request,
  });
}
