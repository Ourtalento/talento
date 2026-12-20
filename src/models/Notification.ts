import { Schema, model, models, type InferSchemaType } from "mongoose";

export const NOTIFICATION_CATEGORIES = ["reminders", "payments", "community", "announcements"] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

/** How long a notification stays in someone's in-app inbox. */
export const NOTIFICATION_TTL_DAYS = 90;

/**
 * One entry in a person's in-app inbox. Every push the server sends is saved
 * here first (chat messages excepted), so the inbox shows what the phone did.
 */
const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, default: "", trim: true },
    /** The app screen it opens, such as /goals. */
    url: { type: String, default: "" },
    category: { type: String, enum: NOTIFICATION_CATEGORIES, required: true },
    broadcastId: { type: Schema.Types.ObjectId, ref: "Broadcast", default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NOTIFICATION_TTL_DAYS * 24 * 60 * 60 });

export type NotificationDocument = InferSchemaType<typeof notificationSchema> & { _id: string };

export const Notification = models.Notification || model("Notification", notificationSchema);
