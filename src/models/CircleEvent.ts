import { Schema, model, models, type InferSchemaType } from "mongoose";

export const CIRCLE_EVENT_KINDS = ["group_coaching", "training", "hot_seat", "networking"] as const;

/** A live Growth Circle session: monthly group coaching, trainings and more. */
const circleEventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 4000 },
    kind: { type: String, enum: CIRCLE_EVENT_KINDS, default: "group_coaching" },
    startsAt: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, default: 60, min: 15, max: 480 },
    joinUrl: { type: String, default: "", trim: true },
    recordingUrl: { type: String, default: "", trim: true },
    hostId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rsvpUserIds: { type: [Schema.Types.ObjectId], default: [] },
    // Members who opened the join link from the app while the class was on.
    attendedUserIds: { type: [Schema.Types.ObjectId], default: [] },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export type CircleEventDocument = InferSchemaType<typeof circleEventSchema> & { _id: string };

export const CircleEvent = models.CircleEvent || model("CircleEvent", circleEventSchema);
