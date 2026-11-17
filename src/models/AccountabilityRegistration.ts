import { Schema, model, models } from "mongoose";

const schema = new Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  occupation: { type: String, required: true, trim: true },
  confirmationEmailSentAt: { type: Date, default: null },
  emailLeaseUntil: { type: Date, default: null },
  dateChangeEmailSentAt: { type: Date, default: null },
  dateChangeLeaseUntil: { type: Date, default: null },
  confirmationIncludedWhatsappLink: { type: Boolean, default: false },
  whatsappGroupEmailSentAt: { type: Date, default: null },
  whatsappGroupLeaseUntil: { type: Date, default: null },
}, { timestamps: true });

export const AccountabilityRegistration =
  models.AccountabilityRegistration || model("AccountabilityRegistration", schema);
