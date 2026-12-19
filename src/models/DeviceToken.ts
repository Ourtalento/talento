import { Schema, model, models, type InferSchemaType } from "mongoose";

/** An Expo push token for one phone, so the server can send push notifications. */
const deviceTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    token: { type: String, required: true, unique: true, trim: true },
    platform: { type: String, enum: ["ios", "android", "web"], required: true },
    lastSeenAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

export type DeviceTokenDocument = InferSchemaType<typeof deviceTokenSchema> & { _id: string };

export const DeviceToken = models.DeviceToken || model("DeviceToken", deviceTokenSchema);
