import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * Screenshots and documents a member sends after finishing a day, for a
 * reviewer to approve. The files are deleted 24 hours after review; the record
 * stays (without them) so history and points remain.
 */
const proofSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    files: {
      type: [
        {
          publicId: { type: String, required: true },
          resourceType: { type: String, enum: ["image", "raw"], default: "image" },
          name: { type: String, default: "" },
          kind: { type: String, enum: ["image", "document"], default: "image" },
          size: { type: Number, default: 0 },
          _id: false,
        },
      ],
      default: [],
    },
    note: { type: String, default: "", trim: true, maxlength: 1000 },
    status: { type: String, enum: ["in_review", "approved", "changes_requested"], default: "in_review", index: true },
    feedback: { type: String, default: "", trim: true, maxlength: 1000 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    filesDeletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

proofSchema.index({ userId: 1, day: 1 }, { unique: true });
proofSchema.index({ reviewedAt: 1, filesDeletedAt: 1 });

export type ProofSubmissionDocument = InferSchemaType<typeof proofSchema> & { _id: string };

export const ProofSubmission = models.ProofSubmission || model("ProofSubmission", proofSchema);
