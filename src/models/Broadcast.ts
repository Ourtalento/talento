import { Schema, model, models, type InferSchemaType } from "mongoose";

export const BROADCAST_AUDIENCES = ["all", "paid", "unpaid", "users", "emails"] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

/**
 * An announcement an admin or the lead coach sent by email, push or both.
 * Kept as a record of who sent what, to whom, and how many it reached.
 */
const broadcastSchema = new Schema(
  {
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    /** The app screen the push opens. */
    url: { type: String, default: "" },
    channels: {
      push: { type: Boolean, default: false },
      email: { type: Boolean, default: false },
    },
    audience: { type: String, enum: BROADCAST_AUDIENCES, required: true },
    status: { type: String, enum: ["sending", "done"], default: "sending" },
    recipients: { type: Number, default: 0 },
    /** People with at least one phone the push reached. */
    pushed: { type: Number, default: 0 },
    /** People who got it in their in-app inbox. */
    inboxed: { type: Number, default: 0 },
    emailed: { type: Number, default: 0 },
    /** Skipped because the person turned announcements off. */
    optedOutPush: { type: Number, default: 0 },
    optedOutEmail: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

broadcastSchema.index({ createdAt: -1 });

export type BroadcastDocument = InferSchemaType<typeof broadcastSchema> & { _id: string };

export const Broadcast = models.Broadcast || model("Broadcast", broadcastSchema);
