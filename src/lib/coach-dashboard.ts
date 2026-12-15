import { Types } from "mongoose";
import { coachEngagementFilter, getCoachDirectory, isLeadOrAdmin, toClientCheckIn, toClientDeliverable } from "./coaching";
import { getAuditCreditDeadline, isAuditCreditAvailable } from "./consulting";
import { asOfferCurrency, getNextInstalmentNumber, getOffer } from "./offers";
import { CheckIn } from "../models/CheckIn";
import { Deliverable } from "../models/Deliverable";
import { Engagement } from "../models/Engagement";
import { Order } from "../models/Order";
import { User } from "../models/User";

type Coach = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null; firstName: string };

export const PIPELINE_COLUMNS = [
  { status: "awaiting_booking", label: "To book" },
  { status: "booked", label: "Booked" },
  { status: "in_progress", label: "In progress" },
  { status: "completed", label: "Completed" },
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Everything the coach pipeline board shows. */
export async function loadPipeline(coach: Coach, now = new Date()) {
  const filter = { ...coachEngagementFilter(coach), status: { $in: PIPELINE_COLUMNS.map((column) => column.status) } };
  const engagements = await Engagement.find(filter).sort({ updatedAt: -1 }).limit(500);
  const engagementIds = engagements.map((engagement) => engagement._id);

  const [users, awaitingReplies, coaches] = await Promise.all([
    User.find({ _id: { $in: engagements.map((engagement) => engagement.userId) } }, { firstName: 1, lastName: 1, email: 1 }),
    CheckIn.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { engagementId: { $in: engagementIds }, coachReply: "" } },
      { $group: { _id: "$engagementId", count: { $sum: 1 } } },
    ]),
    getCoachDirectory(),
  ]);

  const userById = new Map(users.map((user) => [String(user._id), user]));
  const repliesById = new Map(awaitingReplies.map((row) => [String(row._id), row.count]));
  const coachById = new Map(coaches.map((member) => [member.id, member.name]));
  const brandBuildUsers = new Set(
    engagements.filter((engagement) => engagement.offer === "brand_build").map((engagement) => String(engagement.userId))
  );

  const cards = engagements
    .filter((engagement) => engagement.status !== "completed" || now.getTime() - new Date(engagement.completedAt ?? engagement.updatedAt).getTime() < 60 * DAY_MS)
    .map((engagement) => {
      const user = userById.get(String(engagement.userId));
      const nextSession = (engagement.sessions ?? [])
        .filter((session: { status: string; startsAt: Date }) => session.status === "scheduled" && new Date(session.startsAt).getTime() >= now.getTime())
        .sort((a: { startsAt: Date }, b: { startsAt: Date }) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0];

      const flags: { label: string; tone: "gold" | "red" | "muted" }[] = [];
      if (!engagement.intake?.submittedAt && engagement.status !== "completed") flags.push({ label: "No intake", tone: "muted" });
      const replies = repliesById.get(String(engagement._id)) ?? 0;
      if (replies) flags.push({ label: `${replies} check-in${replies > 1 ? "s" : ""} to answer`, tone: "gold" });
      const nextInstalment = getNextInstalmentNumber(engagement);
      if (nextInstalment && engagement.nextInstalmentDueAt) {
        const overdue = new Date(engagement.nextInstalmentDueAt).getTime() < now.getTime();
        flags.push({ label: overdue ? "Instalment overdue" : `Instalment ${nextInstalment} pending`, tone: overdue ? "red" : "muted" });
      }
      if (engagement.offer === "audit" && engagement.status === "completed" && isAuditCreditAvailable(engagement, now) && !brandBuildUsers.has(String(engagement.userId))) {
        const deadline = getAuditCreditDeadline(engagement, now);
        const days = deadline ? Math.ceil((deadline.getTime() - now.getTime()) / DAY_MS) : null;
        flags.push({ label: days !== null ? `Credit window: ${days}d left` : "Credit window open", tone: "gold" });
      }

      return {
        id: String(engagement._id),
        status: engagement.status as string,
        offer: engagement.offer as string,
        offerName: getOffer(engagement.offer).name,
        clientName: user ? `${user.firstName} ${user.lastName}`.trim() : "Unknown client",
        clientEmail: user?.email ?? "",
        coachName: engagement.coachId ? coachById.get(String(engagement.coachId)) ?? "Coach" : "Lead coach",
        currentWeek: engagement.currentWeek ?? 0,
        nextSession: nextSession ? (nextSession.startsAt as Date) : null,
        flags,
        updatedAt: engagement.updatedAt as Date,
      };
    });

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const scopedEngagementIds = isLeadOrAdmin(coach)
    ? null
    : (await Engagement.find(coachEngagementFilter(coach), { _id: 1 })).map((engagement) => engagement._id);
  const orderScope = scopedEngagementIds ? { engagementId: { $in: scopedEngagementIds } } : {};

  const [monthRevenue, allRevenue, auditsPaid, auditsConverted, creditConflicts] = await Promise.all([
    Order.aggregate<{ _id: string | null; total: number }>([
      { $match: { ...orderScope, status: "paid", paidAt: { $gte: monthStart } } },
      { $group: { _id: "$currency", total: { $sum: "$amount" } } },
    ]),
    Order.aggregate<{ _id: string | null; total: number }>([
      { $match: { ...orderScope, status: "paid" } },
      { $group: { _id: "$currency", total: { $sum: "$amount" } } },
    ]),
    Engagement.countDocuments({ ...coachEngagementFilter(coach), offer: "audit", paidAt: { $ne: null } }),
    Engagement.countDocuments({ ...coachEngagementFilter(coach), offer: "audit", creditRedeemedBy: { $ne: null } }),
    isLeadOrAdmin(coach) ? Order.countDocuments({ creditConflict: true }) : Promise.resolve(0),
  ]);

  return {
    columns: PIPELINE_COLUMNS.map((column) => ({
      ...column,
      cards: cards.filter((card) => card.status === column.status),
    })),
    metrics: {
      // Naira and dollar payments are kept apart; they are never added together.
      revenueThisMonth: splitRevenue(monthRevenue),
      revenueAllTime: splitRevenue(allRevenue),
      activeClients: cards.filter((card) => card.status !== "completed").length,
      checkInsToAnswer: [...repliesById.values()].reduce((sum, count) => sum + count, 0),
      auditConversion: auditsPaid ? Math.round((auditsConverted / auditsPaid) * 100) : 0,
      creditConflicts,
    },
  };
}

/** One client's engagement, with everything the coach needs to deliver it. */
export async function loadEngagementForCoach(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  const engagement = await Engagement.findById(id);
  if (!engagement || engagement.status === "awaiting_payment") return null;

  const [user, deliverables, checkIns, orders, otherEngagements] = await Promise.all([
    User.findById(engagement.userId, { firstName: 1, lastName: 1, email: 1, phone: 1, country: 1, createdAt: 1 }),
    Deliverable.find({ engagementId: engagement._id }).sort({ createdAt: -1 }),
    CheckIn.find({ engagementId: engagement._id }).sort({ week: -1 }),
    Order.find({ engagementId: engagement._id }).sort({ createdAt: -1 }),
    Engagement.find({ userId: engagement.userId, _id: { $ne: engagement._id }, status: { $ne: "awaiting_payment" } }, { offer: 1, status: 1 }),
  ]);

  return {
    engagement,
    client: user
      ? {
          name: `${user.firstName} ${user.lastName}`.trim(),
          email: user.email as string,
          phone: (user.phone ?? "") as string,
          country: (user.country ?? "") as string,
        }
      : null,
    deliverables: deliverables.map(toClientDeliverable),
    checkIns: checkIns.map(toClientCheckIn),
    orders: orders.map((order) => ({
      id: String(order._id),
      status: order.status as string,
      amount: order.amount as number,
      instalmentNumber: order.instalmentNumber as number,
      creditApplied: order.creditApplied as number,
      currency: asOfferCurrency(order.currency),
      creditConflict: Boolean(order.creditConflict),
      reference: order.reference as string,
      paidAt: order.paidAt as Date | null,
    })),
    otherEngagements: otherEngagements.map((other) => ({
      id: String(other._id),
      offerName: getOffer(other.offer).name,
      status: other.status as string,
    })),
  };
}

/** Revenue totals per currency (orders from before dollar pricing count as naira). */
function splitRevenue(rows: { _id: string | null; total: number }[]) {
  const total = (currency: string) =>
    rows.filter((row) => (row._id ?? "NGN") === currency).reduce((sum, row) => sum + row.total, 0);
  return { NGN: total("NGN"), USD: total("USD") };
}
