import { sendPushToUser } from "./app-push";
import { Types } from "mongoose";
import {
  AUDIT_CREDIT_WINDOW_DAYS,
  BRAND_BUILD_FREE_CIRCLE_MONTHS,
  BRAND_BUILD_INSTALMENT_INTERVAL_DAYS,
  BRAND_BUILD_INSTALMENTS,
  BRAND_BUILD_WEEKS,
  SPRINT_GRADUATE_DISCOUNT,
  asOfferCurrency,
  getBrandBuildInstalment,
  getCirclePrice,
  getInstalmentAmount,
  getInstalmentCount,
  getNextInstalmentNumber,
  engagementName,
  getOffer,
  getOfferPrice,
  type CircleCycle,
  type OfferCurrency,
} from "./offers";
import { addPaidCircleMonth } from "./circle";
import { getPaystackBaseAmount } from "./programs";
import {
  Engagement,
  type EngagementOffer,
  type EngagementPlan,
} from "../models/Engagement";
import { Order } from "../models/Order";
import { User } from "../models/User";

const DAY_MS = 24 * 60 * 60 * 1000;

// Each Brand Build instalment after the first is due a month after the last.
export const NEXT_INSTALMENT_DUE_DAYS = BRAND_BUILD_INSTALMENT_INTERVAL_DAYS;
/** The six-week Brand Build: the second payment unlocks week 4, so it's due three weeks in. */
export const SIX_WEEK_SECOND_INSTALMENT_DAYS = 21;

export const AUDIT_PRICE = getOffer("audit").price;
export const BRAND_BUILD_PRICE = getOffer("brand_build").price;

/** Two amounts are the same payment when they match to the kobo or cent. */
function sameAmount(a: number, b: number) {
  return Math.round(a * 100) === Math.round(b * 100);
}

const CLOSED_STATUSES = ["completed", "cancelled"];

export function isEngagementOffer(value: unknown): value is EngagementOffer {
  return value === "audit" || value === "brand_build";
}

/** Everything sold through /checkout: the two engagements plus Growth Circle months. */
export type CheckoutOffer = EngagementOffer | "growth_circle";

export function isCheckoutOffer(value: unknown): value is CheckoutOffer {
  return isEngagementOffer(value) || value === "growth_circle";
}

export function isEngagementPlan(value: unknown): value is EngagementPlan {
  return value === "full" || value === "instalments";
}

type EngagementLike = {
  _id: Types.ObjectId | string;
  offer: string;
  status: string;
  paidAt?: Date | null;
  completedAt?: Date | null;
  creditRedeemedBy?: Types.ObjectId | string | null;
  sessions?: { startsAt: Date; status: string }[];
  sprint?: boolean | null;
  totalPrice?: number;
  currency?: string | null;
};

/**
 * The last moment an audit's fee can be credited toward Brand Build:
 * 14 days after the first audit session. Until that session has taken place
 * (or the coach marks the audit complete), the credit stays open.
 */
export function getAuditCreditDeadline(audit: EngagementLike, now = new Date()) {
  // A Brand Sprint's ₦20,000 off Brand Build doesn't run out.
  if (audit.sprint) return null;
  const pastSession = (audit.sessions ?? [])
    .filter((session) => session.status !== "cancelled")
    .map((session) => new Date(session.startsAt))
    .filter((startsAt) => startsAt.getTime() <= now.getTime())
    .sort((a, b) => a.getTime() - b.getTime())[0];

  const base = pastSession ?? (audit.completedAt ? new Date(audit.completedAt) : null);
  return base ? new Date(base.getTime() + AUDIT_CREDIT_WINDOW_DAYS * DAY_MS) : null;
}

export function isAuditCreditAvailable(audit: EngagementLike, now = new Date()) {
  if (audit.offer !== "audit" || !audit.paidAt || audit.creditRedeemedBy) return false;
  if (audit.status === "cancelled" || audit.status === "awaiting_payment") return false;
  const deadline = getAuditCreditDeadline(audit, now);
  return deadline === null || deadline.getTime() >= now.getTime();
}

/**
 * What a Brand Sprint or old Brand Audit takes off Brand Build: a Sprint gives
 * ₦20,000 ($14); an old Brand Audit, its full fee.
 */
export function auditCreditAmount(audit: EngagementLike) {
  if (audit.sprint) return SPRINT_GRADUATE_DISCOUNT[asOfferCurrency(audit.currency)];
  return audit.totalPrice ?? 0;
}

export async function findAvailableAuditCredit(userId: string, now = new Date()) {
  const audits = await Engagement.find({
    userId,
    offer: "audit",
    paidAt: { $ne: null },
    creditRedeemedBy: null,
    status: { $nin: ["cancelled", "awaiting_payment"] },
  }).sort({ paidAt: -1 });

  return audits.find((audit) => isAuditCreditAvailable(audit, now)) ?? null;
}

export type CheckoutQuote =
  | {
      ok: true;
      offer: CheckoutOffer;
      plan: EngagementPlan;
      currency: OfferCurrency;
      instalmentNumber: number;
      listPrice: number;
      credit: number;
      amount: number;
      totalPrice: number;
      engagementId: string | null;
      creditSourceEngagementId: string | null;
      creditDeadline: Date | null;
      /** Growth Circle only: months this payment adds. */
      circleMonths?: number;
    }
  | { ok: false; status: number; message: string };

/**
 * Work out what the client pays now for an offer. Prices are never taken from
 * the client. `currency` is the buyer's (from their country); an engagement
 * already under way keeps the currency it started in.
 */
export async function quoteCheckout({
  userId,
  offer,
  plan,
  currency = "NGN",
  circleCycle = "monthly",
  now = new Date(),
}: {
  userId: string;
  offer: CheckoutOffer;
  plan: EngagementPlan;
  currency?: OfferCurrency;
  circleCycle?: CircleCycle;
  now?: Date;
}): Promise<CheckoutQuote> {
  // Growth Circle: a month, or a year at 15% off. Paying early adds to the current period.
  if (offer === "growth_circle") {
    const { months, price, listPrice } = getCirclePrice(circleCycle, currency);
    return {
      ok: true,
      offer,
      plan: "full",
      currency,
      instalmentNumber: 1,
      listPrice,
      credit: 0,
      amount: price,
      totalPrice: price,
      engagementId: null,
      creditSourceEngagementId: null,
      creditDeadline: null,
      circleMonths: months,
    };
  }

  const open = await Engagement.findOne({
    userId,
    offer,
    status: { $nin: CLOSED_STATUSES },
  }).sort({ createdAt: -1 });

  if (offer === "audit") {
    if (open && open.status !== "awaiting_payment") {
      return { ok: false, status: 409, message: "You already have an audit in progress." };
    }
    const price = getOfferPrice("audit", currency);
    return {
      ok: true,
      offer,
      plan: "full",
      currency,
      instalmentNumber: 1,
      listPrice: price,
      credit: 0,
      amount: price,
      totalPrice: price,
      engagementId: open ? String(open._id) : null,
      creditSourceEngagementId: null,
      creditDeadline: null,
    };
  }

  // Brand Build: the next instalment of an engagement already under way.
  if (open && open.status !== "awaiting_payment") {
    const nextInstalment = getNextInstalmentNumber(open);
    if (nextInstalment) {
      const instalment = getInstalmentAmount(open);
      return {
        ok: true,
        offer,
        plan: "instalments",
        currency: asOfferCurrency(open.currency),
        instalmentNumber: nextInstalment,
        listPrice: instalment,
        credit: 0,
        amount: instalment,
        totalPrice: open.totalPrice,
        engagementId: String(open._id),
        creditSourceEngagementId: null,
        creditDeadline: null,
      };
    }
    return { ok: false, status: 409, message: "Your Brand Build is already paid for." };
  }

  // An audit credit is paid back in the currency the audit was paid in, so a
  // client with one buys Brand Build in that currency.
  const audit = await findAvailableAuditCredit(userId, now);
  const buyIn = audit ? asOfferCurrency(audit.currency) : currency;
  const fullPrice = getOfferPrice("brand_build", buyIn);
  const instalment = getBrandBuildInstalment(buyIn);
  const listPrice = plan === "full" ? fullPrice : instalment;
  const credit = audit ? Math.min(auditCreditAmount(audit), listPrice) : 0;

  return {
    ok: true,
    offer,
    plan,
    currency: buyIn,
    instalmentNumber: 1,
    listPrice,
    credit,
    amount: listPrice - credit,
    totalPrice: plan === "full" ? fullPrice : instalment * BRAND_BUILD_INSTALMENTS,
    engagementId: open ? String(open._id) : null,
    creditSourceEngagementId: audit ? String(audit._id) : null,
    creditDeadline: audit ? getAuditCreditDeadline(audit, now) : null,
  };
}

/** Create (or reuse) the engagement and a pending order for the quoted payment. */
export async function createPendingOrder(
  userId: string,
  quote: Extract<CheckoutQuote, { ok: true }>,
  options: { method?: "paystack" | "manual"; guestTokenHash?: string | null } = {}
) {
  let engagementId = quote.engagementId;

  if (quote.offer === "growth_circle") {
    engagementId = null;
  } else if (!engagementId) {
    const engagement = await Engagement.create({
      userId,
      offer: quote.offer,
      plan: quote.plan,
      status: "awaiting_payment",
      currency: quote.currency,
      totalPrice: quote.totalPrice,
      instalmentCount: quote.plan === "instalments" ? BRAND_BUILD_INSTALMENTS : 1,
      creditSourceEngagementId: quote.creditSourceEngagementId,
      growthCircleMonthsIncluded: quote.offer === "brand_build" ? BRAND_BUILD_FREE_CIRCLE_MONTHS : 0,
      sprint: quote.offer === "audit",
      totalWeeks: quote.offer === "brand_build" ? BRAND_BUILD_WEEKS : null,
    });
    engagementId = String(engagement._id);
  } else if (quote.instalmentNumber === 1) {
    // Unpaid engagement: the client may have switched plan, or gained a credit.
    await Engagement.updateOne(
      { _id: engagementId, status: "awaiting_payment" },
      {
        $set: {
          plan: quote.plan,
          currency: quote.currency,
          totalPrice: quote.totalPrice,
          instalmentCount: quote.plan === "instalments" ? BRAND_BUILD_INSTALMENTS : 1,
          creditSourceEngagementId: quote.creditSourceEngagementId,
        },
      }
    );
  }

  const orderId = new Types.ObjectId();
  const prefix = quote.offer === "audit" ? "AUD" : quote.offer === "brand_build" ? "BB" : "GC";
  const reference = `OT-${prefix}-${orderId.toString()}`;

  const order = await Order.create({
    _id: orderId,
    userId,
    engagementId,
    offer: quote.offer,
    plan: quote.plan,
    instalmentNumber: quote.instalmentNumber,
    circleMonths: quote.offer === "growth_circle" ? (quote.circleMonths ?? 1) : null,
    listPrice: quote.listPrice,
    // Discount, not a credit: the yearly saving is shown as listPrice − amount.
    creditApplied: quote.credit,
    amount: quote.amount,
    currency: quote.currency,
    reference,
    method: options.method ?? "paystack",
    guestTokenHash: options.guestTokenHash ?? null,
  });

  await User.updateOne({ _id: userId }, { $set: { track: "consulting" } });

  return order;
}

type PaystackTransaction = {
  status?: string;
  amount?: number;
  requested_amount?: number | null;
  currency?: string;
  reference?: string;
  paid_at?: string | null;
  metadata?: Record<string, string>;
};

export function isOfferTransaction(transaction?: PaystackTransaction | null) {
  return transaction?.metadata?.kind === "offer";
}

/**
 * Mark an offer order paid and update its engagement, exactly once.
 * The Paystack webhook and the browser callback both call this.
 */
export async function applyOfferPayment(transaction: PaystackTransaction) {
  const reference = transaction.reference;
  if (!reference || transaction.status !== "success") {
    return { ok: false as const, reason: "not_successful" };
  }

  const order = await Order.findOne({ reference });
  if (!order) return { ok: false as const, reason: "order_not_found" };

  const paidAmount = getPaystackBaseAmount(
    { amount: transaction.amount ?? 0, requested_amount: transaction.requested_amount },
    order.amount
  );
  if (
    transaction.currency !== (order.currency ?? "NGN") ||
    !sameAmount(paidAmount, order.amount) ||
    (transaction.metadata?.orderId && transaction.metadata.orderId !== String(order._id))
  ) {
    return { ok: false as const, reason: "amount_mismatch", order };
  }

  const paidAt = transaction.paid_at ? new Date(transaction.paid_at) : new Date();
  return applyPaidOrder(order, paidAt);
}

type OrderRef = { _id: unknown; engagementId?: unknown };

/**
 * Mark a manual (bank transfer) order paid once the team has confirmed the
 * money arrived. Same effects as a Paystack payment.
 */
export async function applyManualPayment(orderId: string, confirmedBy: string, paidAt = new Date()) {
  if (!Types.ObjectId.isValid(orderId)) return { ok: false as const, reason: "order_not_found" };
  const order = await Order.findOne({ _id: orderId, method: "manual" });
  if (!order) return { ok: false as const, reason: "order_not_found" };
  if (order.status !== "pending") return { ok: false as const, reason: "not_pending", order };
  await Order.updateOne({ _id: order._id }, { $set: { confirmedBy } });
  return applyPaidOrder(order, paidAt);
}

/** Claim a pending order as paid and apply it to its engagement or membership, exactly once. */
async function applyPaidOrder(order: OrderRef, paidAt: Date) {
  // "failed" is included: Paystack can confirm a payment after we gave up on it
  // (a slow bank transfer, or the person retried on the same payment page). The
  // money arrived, so the order is paid. Still claimed exactly once.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: ["pending", "failed"] } },
    { $set: { status: "paid", paidAt } },
    { new: true }
  );

  if (!claimed) {
    const engagement = order.engagementId ? await Engagement.findById(order.engagementId) : null;
    return { ok: true as const, applied: false, order, engagement };
  }

  if (claimed.offer === "growth_circle") {
    const months = claimed.circleMonths ?? 1;
    await addPaidCircleMonth(claimed.userId, paidAt, months);
    await User.updateOne({ _id: claimed.userId }, { $set: { pendingOffer: null } });
    await sendPushToUser(claimed.userId, {
      title: "Payment received",
      body: `Your Growth Circle ${months >= 12 ? "year" : "month"} is active. Welcome in.`,
      data: { url: "/membership" },
    });
    return { ok: true as const, applied: true, order: claimed, engagement: null };
  }

  const engagement = await Engagement.findById(order.engagementId);
  if (!engagement) return { ok: false as const, reason: "engagement_not_found", order: claimed };

  let creditApplied = claimed.creditApplied;
  if (creditApplied > 0 && engagement.creditSourceEngagementId) {
    const redeemed = await Engagement.updateOne(
      { _id: engagement.creditSourceEngagementId, creditRedeemedBy: null },
      { $set: { creditRedeemedBy: engagement._id } }
    );
    if (redeemed.modifiedCount !== 1) {
      // The client was charged the reduced amount, but the credit had already
      // been used. Keep the payment and flag it for the team to resolve.
      claimed.creditConflict = true;
      await claimed.save();
      creditApplied = 0;
    }
  }

  const instalmentsPaid = (engagement.instalmentsPaid ?? 0) + 1;
  const set: Record<string, unknown> = {
    instalmentsPaid,
    nextInstalmentDueAt:
      engagement.plan === "instalments" && instalmentsPaid < getInstalmentCount(engagement)
        ? new Date(paidAt.getTime() + (engagement.totalWeeks ? SIX_WEEK_SECOND_INSTALMENT_DAYS : NEXT_INSTALMENT_DUE_DAYS) * DAY_MS)
        : null,
  };
  if (!engagement.paidAt) set.paidAt = paidAt;
  if (claimed.instalmentNumber === 1) set.creditApplied = creditApplied;
  if (engagement.status === "awaiting_payment") set.status = "awaiting_booking";

  const updated = await Engagement.findByIdAndUpdate(
    engagement._id,
    { $set: set, $inc: { amountPaid: claimed.amount } },
    { new: true }
  );

  await User.updateOne(
    { _id: claimed.userId },
    { $set: { track: "consulting", pendingOffer: null } }
  );

  return { ok: true as const, applied: true, order: claimed, engagement: updated };
}

// ---------- cal.com ----------

const DEFAULT_CAL_URL = "https://cal.com/precious-evans-cch1ym/truecallswithpe";

export function getCalEventUrl(offer: EngagementOffer) {
  const specific =
    offer === "audit" ? process.env.CAL_AUDIT_URL : process.env.CAL_BRAND_BUILD_URL;
  return specific || process.env.NEXT_PUBLIC_CAL_URL || DEFAULT_CAL_URL;
}

/** The booking link for a paid engagement, prefilled and tagged so the webhook can match it. */
export function buildBookingUrl({
  engagementId,
  offer,
  name,
  email,
}: {
  engagementId: string;
  offer: EngagementOffer;
  name: string;
  email: string;
}) {
  const url = new URL(getCalEventUrl(offer));
  url.searchParams.set("name", name);
  url.searchParams.set("email", email);
  url.searchParams.set("metadata[engagementId]", engagementId);
  return url.toString();
}

export type CalWebhookBody = {
  triggerEvent?: string;
  payload?: {
    uid?: string;
    rescheduleUid?: string;
    fromReschedule?: string;
    title?: string;
    startTime?: string;
    endTime?: string;
    metadata?: Record<string, unknown>;
    attendees?: { email?: string; name?: string }[];
    location?: string;
    videoCallData?: { url?: string };
  };
};

const BOOKABLE_STATUSES = ["awaiting_booking", "booked", "in_progress"];

async function findEngagementForBooking(payload: NonNullable<CalWebhookBody["payload"]>) {
  const taggedId = payload.metadata?.engagementId;
  if (typeof taggedId === "string" && Types.ObjectId.isValid(taggedId)) {
    return Engagement.findById(taggedId);
  }

  const knownUid = payload.rescheduleUid ?? payload.fromReschedule ?? payload.uid;
  if (knownUid) {
    const byUid = await Engagement.findOne({ "sessions.calBookingUid": knownUid });
    if (byUid) return byUid;
  }

  // Fall back to the attendee's email: their most recent bookable engagement.
  const emails = (payload.attendees ?? [])
    .map((attendee) => attendee.email?.toLowerCase())
    .filter(Boolean) as string[];
  if (!emails.length) return null;
  const users = await User.find({ email: { $in: emails } }, { _id: 1 });
  if (!users.length) return null;
  return Engagement.findOne({
    userId: { $in: users.map((user) => user._id) },
    status: { $in: BOOKABLE_STATUSES },
  }).sort({ updatedAt: -1 });
}

function meetingUrlFrom(payload: NonNullable<CalWebhookBody["payload"]>) {
  const url = payload.videoCallData?.url ?? payload.location ?? "";
  return /^https?:\/\//.test(url) ? url : "";
}

/** Record a cal.com booking, reschedule or cancellation against its engagement. */
export async function applyCalBooking(body: CalWebhookBody) {
  const trigger = body.triggerEvent;
  const payload = body.payload;
  if (!payload?.uid || !trigger) return { handled: false, reason: "invalid_payload" };

  const engagement = await findEngagementForBooking(payload);
  if (!engagement) return { handled: false, reason: "engagement_not_found" };
  if (!BOOKABLE_STATUSES.includes(engagement.status)) {
    return { handled: false, reason: "engagement_not_bookable", engagementId: String(engagement._id) };
  }

  const sessions = engagement.sessions;
  const find = (uid?: string) => (uid ? sessions.find((session: { calBookingUid: string }) => session.calBookingUid === uid) : undefined);

  if (trigger === "BOOKING_CANCELLED") {
    const session = find(payload.uid);
    if (session) session.status = "cancelled";
  } else if (trigger === "BOOKING_CREATED" || trigger === "BOOKING_RESCHEDULED") {
    if (!payload.startTime) return { handled: false, reason: "missing_start_time" };
    const previous = find(payload.rescheduleUid) ?? find(payload.fromReschedule);
    const existing = find(payload.uid) ?? previous;
    const details = {
      calBookingUid: payload.uid,
      title: payload.title ?? "",
      startsAt: new Date(payload.startTime),
      endsAt: payload.endTime ? new Date(payload.endTime) : null,
      status: "scheduled",
      meetingUrl: meetingUrlFrom(payload),
    };
    if (existing) existing.set(details);
    else sessions.push(details);
  } else {
    return { handled: false, reason: "ignored_trigger" };
  }

  const hasScheduled = sessions.some((session: { status: string }) => session.status === "scheduled");
  if (engagement.status === "awaiting_booking" && hasScheduled) engagement.status = "booked";
  if (engagement.status === "booked" && !hasScheduled) engagement.status = "awaiting_booking";

  await engagement.save();
  return { handled: true, engagementId: String(engagement._id), status: engagement.status };
}

/** A safe, serialisable view of an engagement for the client dashboard. */
export function toClientEngagement(
  engagement: {
    _id: unknown;
    offer: string;
    plan: string;
    status: string;
    currency?: string | null;
    totalPrice: number;
    creditApplied?: number;
    amountPaid?: number;
    instalmentsPaid?: number;
    instalmentCount?: number | null;
    nextInstalmentDueAt?: Date | null;
    paidAt?: Date | null;
    completedAt?: Date | null;
    creditRedeemedBy?: unknown;
    growthCircleMonthsIncluded?: number;
    founderTrack?: boolean;
    currentWeek?: number;
    sprint?: boolean | null;
    totalWeeks?: number | null;
    startedAt?: Date | null;
    intake?: { submittedAt?: Date | null } | null;
    sessions?: { _id?: unknown; title?: string; startsAt: Date; endsAt?: Date | null; status: string; meetingUrl?: string }[];
  },
  user: { firstName: string; lastName: string; email: string },
  now = new Date()
) {
  const offer = engagement.offer as EngagementOffer;
  const bookable = BOOKABLE_STATUSES.includes(engagement.status);
  const creditDeadline =
    offer === "audit" ? getAuditCreditDeadline(engagement as EngagementLike, now) : null;

  return {
    id: String(engagement._id),
    offer,
    name: engagementName(engagement),
    plan: engagement.plan,
    status: engagement.status,
    currency: asOfferCurrency(engagement.currency),
    totalPrice: engagement.totalPrice,
    creditApplied: engagement.creditApplied ?? 0,
    amountPaid: engagement.amountPaid ?? 0,
    instalmentsPaid: engagement.instalmentsPaid ?? 0,
    instalmentCount: getInstalmentCount(engagement),
    instalmentAmount: getInstalmentAmount(engagement),
    nextInstalmentDueAt: engagement.nextInstalmentDueAt ?? null,
    paidAt: engagement.paidAt ?? null,
    growthCircleMonthsIncluded: engagement.growthCircleMonthsIncluded ?? 0,
    founderTrack: Boolean(engagement.founderTrack),
    currentWeek: engagement.currentWeek ?? 0,
    sprint: Boolean(engagement.sprint),
    totalWeeks: engagement.totalWeeks ?? null,
    startedAt: engagement.startedAt ?? null,
    completedAt: engagement.completedAt ?? null,
    intakeSubmitted: Boolean(engagement.intake?.submittedAt),
    auditCredit:
      offer === "audit"
        ? {
            available: isAuditCreditAvailable(engagement as EngagementLike, now),
            deadline: creditDeadline,
            amount: auditCreditAmount(engagement as EngagementLike),
          }
        : null,
    sessions: (engagement.sessions ?? []).map((session) => ({
      id: String(session._id ?? ""),
      title: session.title ?? "",
      startsAt: session.startsAt,
      endsAt: session.endsAt ?? null,
      status: session.status,
      meetingUrl: session.meetingUrl ?? "",
    })),
    // Brand Sprints run in cohorts: the team adds the client, there's nothing to book.
    bookingUrl: bookable && !engagement.sprint
      ? buildBookingUrl({
          engagementId: String(engagement._id),
          offer,
          name: `${user.firstName} ${user.lastName}`.trim(),
          email: user.email,
        })
      : null,
  };
}

export type ClientEngagement = ReturnType<typeof toClientEngagement>;
