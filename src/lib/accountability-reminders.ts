import { sendAccountabilityReminderEmail } from "./mailer";
import { AccountabilityRegistration } from "../models/AccountabilityRegistration";
import {
  AccountabilityReminder,
  AccountabilityReminderDelivery,
} from "../models/AccountabilityReminder";

const BATCH_SIZE = 50;

export type ReminderInput = {
  subject: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
};

export function parseReminderInput(body: unknown):
  | { ok: true; value: ReminderInput }
  | { ok: false; message: string } {
  const data = (body ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof data[key] === "string" ? (data[key] as string).trim() : "");
  const value = {
    subject: text("subject"),
    message: text("message"),
    ctaLabel: text("ctaLabel"),
    ctaUrl: text("ctaUrl"),
  };

  if (!value.subject || value.subject.length > 200) {
    return { ok: false, message: "Enter a subject (up to 200 characters)." };
  }
  if (!value.message || value.message.length > 10000) {
    return { ok: false, message: "Enter a message (up to 10,000 characters)." };
  }
  if (Boolean(value.ctaLabel) !== Boolean(value.ctaUrl)) {
    return { ok: false, message: "Fill in both the button text and the button link, or leave both empty." };
  }
  if (value.ctaLabel.length > 60) {
    return { ok: false, message: "Keep the button text under 60 characters." };
  }
  if (value.ctaUrl && !/^https?:\/\/\S+$/i.test(value.ctaUrl)) {
    return { ok: false, message: "The button link must start with https://" };
  }

  return { ok: true, value };
}

export function firstNameOf(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

export async function reminderProgress(reminderId: unknown) {
  const [total, sent] = await Promise.all([
    AccountabilityRegistration.countDocuments({}),
    AccountabilityReminderDelivery.countDocuments({ reminderId, status: "sent" }),
  ]);
  return { total, sent };
}

/**
 * Sends one batch of a reminder. A delivery row is inserted before each email;
 * the unique (reminderId, registrationId) index means a registrant can only
 * be claimed once, so double clicks or overlapping batches never duplicate.
 * A failed send removes its row so the next click retries it.
 */
export async function sendReminderBatch(reminderId: string) {
  const reminder = await AccountabilityReminder.findById(reminderId);
  if (!reminder) return null;

  const claimed = await AccountabilityReminderDelivery.distinct("registrationId", {
    reminderId: reminder._id,
  });
  const failedIds: unknown[] = [];
  let sent = 0;

  const candidates = await AccountabilityRegistration.find({ _id: { $nin: claimed } })
    .sort({ createdAt: 1 })
    .limit(BATCH_SIZE);

  for (const registration of candidates) {
    try {
      await AccountabilityReminderDelivery.create({
        reminderId: reminder._id,
        registrationId: registration._id,
        email: registration.email,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) continue;
      throw error;
    }

    try {
      await sendAccountabilityReminderEmail({
        email: registration.email,
        firstName: firstNameOf(registration.name),
        subject: reminder.subject,
        message: reminder.message,
        ctaLabel: reminder.ctaLabel,
        ctaUrl: reminder.ctaUrl,
      });
      await AccountabilityReminderDelivery.updateOne(
        { reminderId: reminder._id, registrationId: registration._id },
        { $set: { status: "sent" } }
      );
      sent += 1;
    } catch (error) {
      console.error(`Reminder ${reminderId} failed for ${registration.email}`, error);
      await AccountabilityReminderDelivery.deleteOne({
        reminderId: reminder._id,
        registrationId: registration._id,
      });
      failedIds.push(registration._id);
    }
  }

  const [total, claimedNow] = await Promise.all([
    AccountabilityRegistration.countDocuments({}),
    AccountabilityReminderDelivery.countDocuments({ reminderId: reminder._id }),
  ]);

  const progress = await reminderProgress(reminder._id);
  return {
    sent,
    failed: failedIds.length,
    remaining: Math.max(total - claimedNow, 0),
    total: progress.total,
    sentTotal: progress.sent,
  };
}
