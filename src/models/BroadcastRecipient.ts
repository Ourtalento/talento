import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * One person an announcement goes to. The audience is fixed when the
 * announcement is created; batches then claim recipients with a short lease,
 * so a double click or a retry never sends to anyone twice.
 */
const broadcastRecipientSchema = new Schema(
  {
    broadcastId: { type: Schema.Types.ObjectId, ref: "Broadcast", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    email: { type: String, required: true, lowercase: true, trim: true },
    status: { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
    leaseUntil: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    /** Each step is recorded, so a retry after a failed email never pushes twice. */
    pushDone: { type: Boolean, default: false },
    emailDone: { type: Boolean, default: false },
    error: { type: String, default: "" },
  },
  { timestamps: true }
);

broadcastRecipientSchema.index({ broadcastId: 1, email: 1 }, { unique: true });
broadcastRecipientSchema.index({ broadcastId: 1, status: 1 });

export type BroadcastRecipientDocument = InferSchemaType<typeof broadcastRecipientSchema> & { _id: string };

export const BroadcastRecipient = models.BroadcastRecipient || model("BroadcastRecipient", broadcastRecipientSchema);
