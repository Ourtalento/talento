import { Schema, model, models, type InferSchemaType } from "mongoose";

export const AUDIT_CATEGORIES = [
  "auth",
  "people",
  "community",
  "library",
  "booking",
  "notification",
  "payment",
  "content",
  "security",
] as const;
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

export const AUDIT_SEVERITIES = ["info", "warning", "critical"] as const;
export type AuditSeverity = (typeof AUDIT_SEVERITIES)[number];

/**
 * One thing that happened: a sign-in (or a failed one), or a change someone on
 * the team made. Kept for a year, then MongoDB removes it.
 */
const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    actorName: { type: String, default: "" },
    actorEmail: { type: String, default: "", lowercase: true, trim: true },
    actorRole: { type: String, default: "" },
    /** A dotted name such as "community.delete" or "auth.login_failed". */
    action: { type: String, required: true, index: true },
    category: { type: String, enum: AUDIT_CATEGORIES, required: true, index: true },
    severity: { type: String, enum: AUDIT_SEVERITIES, default: "info", index: true },
    summary: { type: String, required: true, maxlength: 500 },
    targetType: { type: String, default: "" },
    targetId: { type: String, default: "" },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "", maxlength: 300 },
    meta: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema> & { _id: string };

export const AuditLog = models.AuditLog || model("AuditLog", auditLogSchema);
