import { Schema, model, models, type InferSchemaType } from "mongoose";

export const DELIVERABLE_TYPES = [
  "audit_report",
  "positioning",
  "messaging",
  "content_pillars",
  "content_plan",
  "roadmap",
  "offer",
  "other",
] as const;

export type DeliverableType = (typeof DELIVERABLE_TYPES)[number];

/** A piece of work a coach shares with the client: it shows in their Brand Vault. */
const deliverableSchema = new Schema(
  {
    engagementId: { type: Schema.Types.ObjectId, ref: "Engagement", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: DELIVERABLE_TYPES, default: "other" },
    title: { type: String, required: true, trim: true },
    // Written content (plain text, line breaks kept), a link, an uploaded file, or a mix.
    body: { type: String, default: "", trim: true },
    linkUrl: { type: String, default: "", trim: true },
    fileUrl: { type: String, default: "" },
    filePublicId: { type: String, default: "" },
    fileName: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export type DeliverableDocument = InferSchemaType<typeof deliverableSchema> & { _id: string };

export const Deliverable = models.Deliverable || model("Deliverable", deliverableSchema);
