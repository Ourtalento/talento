import { sendSubscriptionReminderEmail } from "./mailer";
import {
  formatMoney,
  getEffectivePricingCountry,
  getProgramPriceForCountry,
  hasActivePaidAccess,
} from "./programs";
import { User } from "../models/User";

const DAY_MS = 24 * 60 * 60 * 1000;
// Nigeria (WAT) is UTC+1 all year, with no daylight saving.
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

// Students can renew early once they are this close to expiry.
export const RENEWAL_WINDOW_DAYS = 10;

export const REMINDER_CADENCES = [
  { key: "10_days", days: 10 },
  { key: "7_days", days: 7 },
  { key: "3_days", days: 3 },
  { key: "1_day", days: 1 },
  { key: "expires_today", days: 0 },
] as const;

export type ReminderCadence = (typeof REMINDER_CADENCES)[number]["key"];

export function getSiteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.SITE_URL ??
    "https://ourtalento.com"
  ).replace(/\/+$/, "");
}

export function getRenewUrl() {
  return `${getSiteUrl()}/dashboard?renew=1`;
}

function lagosDayNumber(date: Date) {
  return Math.floor((date.getTime() + LAGOS_OFFSET_MS) / DAY_MS);
}

type ExpiringUser = {
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
};

export function getAccessEndDate(user: ExpiringUser) {
  const end = user.accessEndDate ?? user.subscriptionExpiresAt;
  return end ? new Date(end) : null;
}

/** Calendar days (Lagos time) until access ends: 0 = ends today, negative = ended. */
export function getDaysUntilExpiry(user: ExpiringUser, now = new Date()) {
  const end = getAccessEndDate(user);
  if (!end) return null;
  return lagosDayNumber(end) - lagosDayNumber(now);
}

export function isInRenewalWindow(user: ExpiringUser, now = new Date()) {
  const days = getDaysUntilExpiry(user, now);
  return days !== null && days <= RENEWAL_WINDOW_DAYS;
}

/**
 * The reminder that should go out today. If a daily run was missed, this
 * picks the most urgent reminder that applies instead of sending stale ones.
 */
export function getDueReminder(
  daysLeft: number | null,
  alreadySent: readonly string[] = []
) {
  if (daysLeft === null || daysLeft < 0 || daysLeft > RENEWAL_WINDOW_DAYS) {
    return null;
  }

  const applicable = REMINDER_CADENCES.filter((cadence) => cadence.days >= daysLeft);
  const due = applicable[applicable.length - 1];
  if (!due || alreadySent.includes(due.key)) return null;

  return {
    cadence: due.key,
    // Mark earlier (skipped) reminders as handled too so they never go out late.
    markSent: applicable.map((cadence) => cadence.key),
  };
}

export async function expireLapsedMemberships(now = new Date()) {
  const result = await User.updateMany(
    {
      role: "student",
      paymentStatus: true,
      accessStatus: "active",
      $or: [
        { accessEndDate: { $lt: now } },
        { accessEndDate: null, subscriptionExpiresAt: { $lt: now } },
      ],
    },
    { $set: { accessStatus: "expired" } }
  );

  return result.modifiedCount;
}

export async function sendDueSubscriptionReminders(now = new Date()) {
  const windowEnd = new Date(now.getTime() + (RENEWAL_WINDOW_DAYS + 1) * DAY_MS);
  const users = await User.find({
    role: "student",
    paymentStatus: true,
    accessStatus: "active",
    $or: [
      { accessEndDate: { $gte: new Date(now.getTime() - DAY_MS), $lte: windowEnd } },
      {
        accessEndDate: null,
        subscriptionExpiresAt: {
          $gte: new Date(now.getTime() - DAY_MS),
          $lte: windowEnd,
        },
      },
    ],
  });

  let sent = 0;
  const failures: string[] = [];

  for (const user of users) {
    if (!hasActivePaidAccess(user)) continue;

    const expiresAt = getAccessEndDate(user);
    const due = getDueReminder(
      getDaysUntilExpiry(user, now),
      user.subscriptionReminderSent ?? []
    );
    if (!expiresAt || !due) continue;

    try {
      const pricing = getProgramPriceForCountry(
        user.selectedPlanType ?? user.program,
        getEffectivePricingCountry(user),
        "renewal"
      );
      await sendSubscriptionReminderEmail({
        email: user.email,
        firstName: user.firstName,
        expiresAt,
        amount:
          pricing?.formattedRenewalAmount ??
          formatMoney(
            user.selectedRenewalAmount || user.monthlySubscriptionAmount || 0,
            user.selectedCurrency ?? "USD"
          ),
        cadence: due.cadence,
        renewUrl: getRenewUrl(),
      });
      user.subscriptionReminderSent = Array.from(
        new Set([...(user.subscriptionReminderSent ?? []), ...due.markSent])
      );
      await user.save();
      sent += 1;
    } catch (error) {
      console.error(`Failed to send subscription reminder to ${user.email}`, error);
      failures.push(user.email);
    }
  }

  return { checked: users.length, sent, failed: failures.length, failures };
}

export async function runSubscriptionMaintenance(now = new Date()) {
  // Send reminders first so "expires today" goes out before the account is
  // flipped to expired later in the day.
  const reminders = await sendDueSubscriptionReminders(now);
  const expired = await expireLapsedMemberships(now);
  return { ...reminders, expired };
}
