import { Schema, model, models } from "mongoose";

// A custom reminder an admin wrote and sent to Accountability Workshop registrants.
const reminderSchema = new Schema(
  {
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    ctaLabel: { type: String, default: "", trim: true },
    ctaUrl: { type: String, default: "", trim: true },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

// One row per registrant per reminder. The unique index is what guarantees
// nobody gets the same reminder twice, even if Send is clicked twice.
const deliverySchema = new Schema(
  {
    reminderId: { type: Schema.Types.ObjectId, required: true, ref: "AccountabilityReminder" },
    registrationId: { type: Schema.Types.ObjectId, required: true },
    email: { type: String, required: true },
    status: { type: String, enum: ["sending", "sent"], default: "sending" },
  },
  { timestamps: true }
);
deliverySchema.index({ reminderId: 1, registrationId: 1 }, { unique: true });

export const AccountabilityReminder =
  models.AccountabilityReminder || model("AccountabilityReminder", reminderSchema);

export const AccountabilityReminderDelivery =
  models.AccountabilityReminderDelivery ||
  model("AccountabilityReminderDelivery", deliverySchema);
