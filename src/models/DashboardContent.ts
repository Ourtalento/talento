import { Schema, model, models, type InferSchemaType } from "mongoose";
import { PROGRAMS } from "../lib/programs";

const programCodes = PROGRAMS.map((program) => program.code);

const liveClassSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    startsAt: { type: Date, required: true },
    meetingUrl: { type: String, default: "", trim: true },
    bookingUrl: { type: String, default: "", trim: true },
    accessPrograms: {
      type: [String],
      enum: programCodes,
      default: ["core", "private", "elite"],
    },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

liveClassSchema.index({ startsAt: 1, isPublished: 1 });
liveClassSchema.index({ accessPrograms: 1 });

const resourceSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    type: {
      type: String,
      enum: ["pdf", "download", "link", "material"],
      default: "material",
    },
    url: { type: String, required: true, trim: true },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

resourceSchema.index({ isPublished: 1, createdAt: -1 });

const notificationSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        "payment",
        "new_lesson",
        "new_video",
        "task_reminder",
        "live_class",
        "announcement",
      ],
      default: "announcement",
    },
    audiencePrograms: {
      type: [String],
      enum: programCodes,
      default: ["core", "private", "elite"],
    },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

notificationSchema.index({ audiencePrograms: 1, isPublished: 1, createdAt: -1 });

export type LiveClassDocument = InferSchemaType<typeof liveClassSchema> & {
  _id: string;
};

export const LiveClass =
  models.LiveClass || model("LiveClass", liveClassSchema);
export const ResourceItem =
  models.ResourceItem || model("ResourceItem", resourceSchema);
export const NotificationItem =
  models.NotificationItem || model("NotificationItem", notificationSchema);
