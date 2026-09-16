import { Schema, model, models, type InferSchemaType } from "mongoose";

const eventTicketSchema = new Schema(
  {
    eventSlug: { type: String, required: true, trim: true, index: true },
    eventName: { type: String, required: true, trim: true, index: true },
    eventDate: { type: String, required: true, trim: true },
    userName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phoneNumber: { type: String, required: true, trim: true },
    ticketId: { type: String, required: true, unique: true, index: true },
    amountDue: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    paymentReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      index: true,
    },
    paymentTimestamp: { type: Date, default: null, index: true },
    qrCodeData: { type: String, default: "" },
    paystackAccessCode: { type: String, default: "" },
    paystackAuthorizationUrl: { type: String, default: "" },
    confirmationEmailSent: { type: Boolean, default: false, index: true },
    emailDeliveryStatus: {
      type: String,
      enum: ["pending", "sending", "sent", "failed"],
      default: "pending",
    },
    emailDeliveryAttemptedAt: { type: Date, default: null },
    lastEmailSentAt: { type: Date, default: null },
    lastEmailError: { type: String, default: "" },
  },
  { timestamps: true, collection: "event_tickets" }
);

// Supports the admin dashboard's primary query: paid attendees for an event,
// ordered by payment time.
eventTicketSchema.index({
  eventSlug: 1,
  paymentStatus: 1,
  paymentTimestamp: -1,
});
eventTicketSchema.index({
  eventName: 1,
  paymentStatus: 1,
  paymentTimestamp: -1,
});

export type EventTicketDocument = InferSchemaType<typeof eventTicketSchema> & {
  _id: string;
};

export const EventTicket =
  models.EventTicket || model("EventTicket", eventTicketSchema);
