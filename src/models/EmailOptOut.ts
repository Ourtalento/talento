import { Schema, model, models } from "mongoose";

/**
 * An address that used the unsubscribe link in an announcement email. It
 * covers addresses without an account too. Turning announcement emails back
 * on in the app removes it.
 */
const emailOptOutSchema = new Schema(
  { email: { type: String, required: true, unique: true, lowercase: true, trim: true } },
  { timestamps: true }
);

export const EmailOptOut = models.EmailOptOut || model("EmailOptOut", emailOptOutSchema);
