import { CIRCLE_GRACE_DAYS } from "./circle-grace";
import { sendPushToUser } from "./app-push";
import { auditCreditAmount, getAuditCreditDeadline, isAuditCreditAvailable } from "./consulting";
import {
  sendCircleRenewalReminderEmail,
  sendAuditCompletedEmail,
  sendAuditCreditExpiringEmail,
  sendCheckInReplyEmail,
  sendDeliverableAddedEmail,
  sendInstalmentReminderEmail,
} from "./mailer";
import { asOfferCurrency, formatOfferMoney, getInstalmentAmount, getInstalmentCount, getNextInstalmentNumber } from "./offers";
import { getSiteUrl } from "./subscriptions";
import { Engagement } from "../models/Engagement";
import { Membership } from "../models/Membership";
import { Order } from "../models/Order";
import { User } from "../models/User";

const DAY_MS = 24 * 60 * 60 * 1000;

type EngagementRef = { _id: unknown; userId: unknown };

/**
 * Claim a one-off email key on an engagement. Returns false if it was already
 * claimed, so the same email never goes out twice.
 */
async function claimEmail(engagementId: unknown, key: string) {
  const result = await Engagement.updateOne(
    { _id: engagementId, emailsSent: { $ne: key } },
    { $push: { emailsSent: key } }
  );
  return result.modifiedCount === 1;
}

async function releaseEmail(engagementId: unknown, key: string) {
  await Engagement.updateOne({ _id: engagementId }, { $pull: { emailsSent: key } });
}

async function sendOnce(engagement: EngagementRef, key: string, send: () => Promise<void>) {
  if (!(await claimEmail(engagement._id, key))) return false;
  try {
    await send();
    return true;
  } catch (error) {
    await releaseEmail(engagement._id, key);
    console.error(`Consulting email ${key} failed for engagement ${String(engagement._id)}`, error);
    return false;
  }
}

export async function sendAuditCompletedEmailIfNeeded(engagement: EngagementRef & Parameters<typeof getAuditCreditDeadline>[0]) {
  const user = await User.findById(engagement.userId);
  const deadline = getAuditCreditDeadline(engagement);
  if (!user || (!deadline && !engagement.sprint)) return false;
  return sendOnce(engagement, "audit_completed", () =>
    sendAuditCompletedEmail({
      email: user.email,
      firstName: user.firstName,
      creditDeadline: deadline,
      sprintDiscount: engagement.sprint ? formatOfferMoney(auditCreditAmount(engagement), asOfferCurrency(engagement.currency)) : null,
      vaultUrl: `${getSiteUrl()}/dashboard/vault`,
      brandBuildUrl: `${getSiteUrl()}/checkout?offer=brand_build`,
    })
  );
}

/** Not deduplicated: every new deliverable gets its own email. */
export async function notifyDeliverableAdded(userId: unknown, title: string) {
  const user = await User.findById(userId);
  if (!user) return false;
  try {
    await sendDeliverableAddedEmail({
      email: user.email,
      firstName: user.firstName,
      title,
      vaultUrl: `${getSiteUrl()}/dashboard/vault`,
    });
    return true;
  } catch (error) {
    console.error("Deliverable email failed", error);
    return false;
  }
}

export async function notifyCheckInReply(userId: unknown, week: number) {
  const user = await User.findById(userId);
  if (!user) return false;
  try {
    await sendCheckInReplyEmail({
      email: user.email,
      firstName: user.firstName,
      week,
      checkInsUrl: `${getSiteUrl()}/dashboard/check-ins`,
    });
    return true;
  } catch (error) {
    console.error("Check-in reply email failed", error);
    return false;
  }
}

/** Instalment reminders: 3 days before, on the due date, and 3 days overdue. */
export const INSTALMENT_REMINDERS = [
  { key: "instalment_3_days", daysBefore: 3 },
  { key: "instalment_due", daysBefore: 0 },
  { key: "instalment_overdue", daysBefore: -3 },
] as const;

/**
 * Reminder keys are per instalment ("instalment_3_3_days"). Instalment 2 uses
 * the original unnumbered keys, so reminders already sent before Brand Build
 * moved to three payments are never sent again.
 */
function reminderKey(key: string, instalmentNumber: number) {
  return instalmentNumber === 2 ? key : key.replace("instalment_", `instalment_${instalmentNumber}_`);
}

export function dueInstalmentReminder(dueAt: Date, sent: readonly string[], now = new Date(), instalmentNumber = 2) {
  const daysLeft = Math.floor((dueAt.getTime() - now.getTime()) / DAY_MS);
  const applicable = INSTALMENT_REMINDERS.filter((reminder) => daysLeft <= reminder.daysBefore).map((reminder) => ({
    ...reminder,
    key: reminderKey(reminder.key, instalmentNumber),
  }));
  const latest = applicable[applicable.length - 1];
  if (!latest || sent.includes(latest.key)) return null;
  // Mark skipped earlier reminders as handled so they never go out late.
  return { key: latest.key, overdue: latest.daysBefore < 0, skip: applicable.map((reminder) => reminder.key) };
}

/** Daily job: instalment reminders and audit-credit-expiring nudges. */
export async function runConsultingReminders(now = new Date()) {
  let instalmentReminders = 0;
  let creditReminders = 0;

  const owing = await Engagement.find({
    offer: "brand_build",
    plan: "instalments",
    instalmentsPaid: { $gte: 1 },
    nextInstalmentDueAt: { $ne: null, $lte: new Date(now.getTime() + 3 * DAY_MS) },
    status: { $nin: ["cancelled", "completed"] },
  });

  for (const engagement of owing) {
    const instalmentNumber = getNextInstalmentNumber(engagement);
    if (!instalmentNumber) continue;
    const due = dueInstalmentReminder(engagement.nextInstalmentDueAt, engagement.emailsSent ?? [], now, instalmentNumber);
    if (!due) continue;
    const user = await User.findById(engagement.userId);
    if (!user) continue;
    const sent = await sendOnce(engagement, due.key, () =>
      sendInstalmentReminderEmail({
        email: user.email,
        firstName: user.firstName,
        amount: getInstalmentAmount(engagement),
        currency: asOfferCurrency(engagement.currency),
        instalmentNumber,
        totalInstalments: getInstalmentCount(engagement),
        dueAt: engagement.nextInstalmentDueAt,
        overdue: due.overdue,
        payUrl: `${getSiteUrl()}/checkout?offer=brand_build&plan=instalments`,
      })
    );
    if (sent) {
      instalmentReminders += 1;
      await Engagement.updateOne({ _id: engagement._id }, { $addToSet: { emailsSent: { $each: due.skip } } });
    }
  }

  // Audits whose credit closes within 3 days and that haven't turned into a Brand Build.
  const audits = await Engagement.find({
    offer: "audit",
    creditRedeemedBy: null,
    paidAt: { $ne: null },
    status: { $nin: ["cancelled", "awaiting_payment"] },
    emailsSent: { $ne: "credit_expiring" },
  });

  for (const audit of audits) {
    const deadline = getAuditCreditDeadline(audit, now);
    if (!deadline || !isAuditCreditAvailable(audit, now)) continue;
    const daysLeft = (deadline.getTime() - now.getTime()) / DAY_MS;
    if (daysLeft > 3) continue;
    const hasBrandBuild = await Engagement.exists({
      userId: audit.userId,
      offer: "brand_build",
      status: { $ne: "awaiting_payment" },
    });
    if (hasBrandBuild) continue;
    const user = await User.findById(audit.userId);
    if (!user) continue;
    const sent = await sendOnce(audit, "credit_expiring", () =>
      sendAuditCreditExpiringEmail({
        email: user.email,
        firstName: user.firstName,
        deadline,
        brandBuildUrl: `${getSiteUrl()}/checkout?offer=brand_build`,
        credit: audit.totalPrice,
        currency: asOfferCurrency(audit.currency),
      })
    );
    if (sent) creditReminders += 1;
  }

  // Growth Circle: a nudge 3 days before access ends, and one when it has ended.
  let circleReminders = 0;
  const memberships = await Membership.find({
    accessEndsAt: { $gte: new Date(now.getTime() - 2 * DAY_MS), $lte: new Date(now.getTime() + 3 * DAY_MS) },
  });
  for (const membership of memberships) {
    const expired = membership.accessEndsAt.getTime() <= now.getTime();
    const key = `${expired ? "circle_ended" : "circle_renew_soon"}:${membership.accessEndsAt.toISOString().slice(0, 10)}`;
    const claimed = await Membership.updateOne(
      { _id: membership._id, emailsSent: { $ne: key } },
      { $push: { emailsSent: key } }
    );
    if (claimed.modifiedCount !== 1) continue;
    const user = await User.findById(membership.userId);
    if (!user) continue;
    try {
      // Quote the renewal in the currency they last paid in.
      const lastPayment = await Order.findOne(
        { userId: membership.userId, offer: "growth_circle", status: "paid" },
        { currency: 1 }
      ).sort({ paidAt: -1 });
      await sendCircleRenewalReminderEmail({
        email: user.email,
        firstName: user.firstName,
        accessEndsAt: membership.accessEndsAt,
        expired,
        renewUrl: `${getSiteUrl()}/checkout?offer=growth_circle`,
        currency: asOfferCurrency(lastPayment?.currency),
      });
      circleReminders += 1;
      await sendPushToUser(membership.userId, {
        title: expired ? "Your Growth Circle month has ended" : "Your Growth Circle month ends soon",
        body: expired
          ? `You have ${CIRCLE_GRACE_DAYS} days to renew and keep your community, tasks and calls.`
          : "Renew now and the new month starts when this one ends.",
        data: { url: "/membership" },
      });
    } catch (error) {
      await Membership.updateOne({ _id: membership._id }, { $pull: { emailsSent: key } });
      console.error(`Growth Circle reminder failed for ${String(membership.userId)}`, error);
    }
  }

  return { instalmentReminders, creditReminders, circleReminders };
}
