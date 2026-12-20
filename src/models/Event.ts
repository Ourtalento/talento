import { Schema, model, models, type InferSchemaType } from "mongoose";

export const EVENT_MODES = ["in_person", "online"] as const;

/**
 * An event people book in the app: a workshop, mixer or clinic, in person or
 * online. Admins create them in the coach portal. Free events book straight
 * away; paid ones go through checkout.
 */
const eventSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", trim: true, maxlength: 4000 },
    coverUrl: { type: String, default: "", trim: true },
    mode: { type: String, enum: EVENT_MODES, default: "in_person" },
    venue: { type: String, default: "", trim: true, maxlength: 200 },
    // Online events: shown to people with a ticket from 30 minutes before.
    joinUrl: { type: String, default: "", trim: true },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true },
    // 0 = no limit.
    capacity: { type: Number, default: 0, min: 0 },
    // Naira; 0 = free. Points prices arrive with Growth points.
    priceNgn: { type: Number, default: 0, min: 0 },
    pricePoints: { type: Number, default: 0, min: 0 },
    registrationOpen: { type: Boolean, default: true },
    published: { type: Boolean, default: false },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export type EventDocument = InferSchemaType<typeof eventSchema> & { _id: string };

export const Event = models.Event || model("Event", eventSchema);
