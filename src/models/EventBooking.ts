import { Schema, model, models, type InferSchemaType } from "mongoose";

/**
 * One person's place at an event, with the ticket code their QR carries.
 * Pending while a paid booking waits for payment; confirmed once paid (or
 * straight away for free events). Checked in at the door.
 */
const eventBookingSchema = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    status: { type: String, enum: ["pending", "confirmed", "cancelled"], default: "pending", index: true },
    ticketCode: { type: String, required: true, unique: true },
    // Pending bookings hold a place until this time, like stock in a basket.
    holdExpiresAt: { type: Date, default: null },
    confirmedAt: { type: Date, default: null },
    checkedInAt: { type: Date, default: null },
    checkedInBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

eventBookingSchema.index({ eventId: 1, userId: 1 }, { unique: true });
eventBookingSchema.index({ eventId: 1, status: 1 });

export type EventBookingDocument = InferSchemaType<typeof eventBookingSchema> & { _id: string };

export const EventBooking = models.EventBooking || model("EventBooking", eventBookingSchema);
