import { Schema, model, models, type InferSchemaType } from "mongoose";

const eventRegistrationSchema = new Schema(
  {
    eventSlug: { type: String, required: true, trim: true, index: true },
    eventTitle: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, required: true, trim: true },
    amount: { type: Number, required: true },
    currency: { type: String, enum: ["NGN"], default: "NGN" },
    paymentReference: { type: String, required: true, unique: true, index: true },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      index: true,
    },
    paidAt: { type: Date, default: null },
    paystackAccessCode: { type: String, default: "" },
    paystackAuthorizationUrl: { type: String, default: "" },
    confirmationEmailSent: { type: Boolean, default: false },
    lastEmailSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

eventRegistrationSchema.index({ eventSlug: 1, email: 1 });
eventRegistrationSchema.index({ eventSlug: 1, paymentStatus: 1 });

export type EventRegistrationDocument = InferSchemaType<
  typeof eventRegistrationSchema
> & {
  _id: string;
};

export const EventRegistration =
  models.EventRegistration ||
  model("EventRegistration", eventRegistrationSchema);
