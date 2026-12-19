import { Schema, model, models, type InferSchemaType } from "mongoose";

export const REPORT_TARGETS = ["person", "community", "message"] as const;
export const REPORT_REASONS = ["spam", "harassment", "inappropriate", "fake", "other"] as const;

/** Something a member flagged for the team to look at. */
const reportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    targetType: { type: String, enum: REPORT_TARGETS, required: true },
    // A user id, community slug or message id, depending on targetType.
    targetId: { type: String, required: true },
    reason: { type: String, enum: REPORT_REASONS, default: "other" },
    details: { type: String, default: "", trim: true, maxlength: 1000 },
    status: { type: String, enum: ["open", "resolved", "dismissed"], default: "open", index: true },
    resolution: { type: String, default: "", trim: true, maxlength: 300 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export type ReportDocument = InferSchemaType<typeof reportSchema> & { _id: string };

export const Report = models.Report || model("Report", reportSchema);
