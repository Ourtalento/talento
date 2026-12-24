import { Types } from "mongoose";
import { programmeWeeks } from "./offers";
import { getCurrentUserDocument } from "./server-auth";
import { CheckIn } from "../models/CheckIn";
import { Deliverable, type DeliverableType } from "../models/Deliverable";
import { Engagement } from "../models/Engagement";
import { Order } from "../models/Order";
import { User } from "../models/User";

export const DELIVERABLE_LABELS: Record<DeliverableType, string> = {
  audit_report: "Audit report",
  positioning: "Positioning statement",
  messaging: "Messaging framework",
  content_pillars: "Content pillars",
  content_plan: "60-day content calendar",
  roadmap: "90-day roadmap",
  offer: "Offer design",
  other: "Resource",
};

// Which of the four pillars each deliverable locks in.
const PILLAR_FOR: Record<DeliverableType, "identity" | "visibility" | "value" | null> = {
  audit_report: "identity",
  positioning: "identity",
  messaging: "value",
  content_pillars: "visibility",
  content_plan: "visibility",
  roadmap: "value",
  offer: "value",
  other: null,
};

type CoachUser = {
  _id: Types.ObjectId | string;
  role: string;
  isLeadCoach?: boolean | null;
  coachActive?: boolean | null;
};

/** Admins and the lead coach see every client; other coaches see their own. */
export function isLeadOrAdmin(user: CoachUser) {
  return user.role === "admin" || (user.role === "coach" && Boolean(user.isLeadCoach));
}

export function isActiveCoach(user: CoachUser | null | undefined) {
  if (!user) return false;
  if (user.role === "admin") return true;
  return user.role === "coach" && user.coachActive !== false;
}

export async function requireCoach() {
  const user = await getCurrentUserDocument();
  if (!user) throw new Error("Unauthorized");
  if (!isActiveCoach(user)) throw new Error("Forbidden");
  return user;
}

/** Mongo filter for the engagements this coach may see. */
export function coachEngagementFilter(coach: CoachUser) {
  if (isLeadOrAdmin(coach)) return {};
  return { coachId: coach._id };
}

export function canCoachEngagement(
  coach: CoachUser,
  engagement: { coachId?: Types.ObjectId | string | null }
) {
  if (isLeadOrAdmin(coach)) return true;
  return Boolean(engagement.coachId) && String(engagement.coachId) === String(coach._id);
}

export function toClientDeliverable(deliverable: {
  _id: unknown;
  engagementId: unknown;
  type: string;
  title: string;
  body?: string;
  linkUrl?: string;
  fileUrl?: string;
  fileName?: string;
  createdAt?: Date;
}) {
  const type = deliverable.type as DeliverableType;
  return {
    id: String(deliverable._id),
    engagementId: String(deliverable.engagementId),
    type,
    typeLabel: DELIVERABLE_LABELS[type] ?? "Resource",
    title: deliverable.title,
    body: deliverable.body ?? "",
    linkUrl: deliverable.linkUrl ?? "",
    fileUrl: deliverable.fileUrl ?? "",
    fileName: deliverable.fileName ?? "",
    createdAt: deliverable.createdAt ?? null,
  };
}

export type ClientDeliverable = ReturnType<typeof toClientDeliverable>;

export function toClientCheckIn(checkIn: {
  _id: unknown;
  engagementId: unknown;
  week: number;
  wins: string;
  blockers?: string;
  nextSteps: string;
  confidence?: number;
  coachReply?: string;
  repliedAt?: Date | null;
  createdAt?: Date;
}) {
  return {
    id: String(checkIn._id),
    engagementId: String(checkIn.engagementId),
    week: checkIn.week,
    wins: checkIn.wins,
    blockers: checkIn.blockers ?? "",
    nextSteps: checkIn.nextSteps,
    confidence: checkIn.confidence ?? 3,
    coachReply: checkIn.coachReply ?? "",
    repliedAt: checkIn.repliedAt ?? null,
    createdAt: checkIn.createdAt ?? null,
  };
}

export type ClientCheckIn = ReturnType<typeof toClientCheckIn>;

/** The week a client should check in for: the current programme week, or 1. */
export function getCheckInWeek(engagement: { currentWeek?: number | null; totalWeeks?: number | null }) {
  const week = engagement.currentWeek ?? 0;
  return Math.min(Math.max(week, 1), programmeWeeks(engagement));
}

/**
 * Progress across the four pillars, from what has actually been delivered
 * (Identity, Visibility, Value) and how consistently the client checks in
 * (Accountability).
 */
export function computePillarProgress(
  deliverables: { type: string }[],
  checkIns: { week: number }[],
  totalWeeks?: number | null
) {
  const counts = { identity: 0, visibility: 0, value: 0 };
  for (const deliverable of deliverables) {
    const pillar = PILLAR_FOR[deliverable.type as DeliverableType];
    if (pillar) counts[pillar] += 1;
  }
  const target = { identity: 2, visibility: 2, value: 2 };
  const pct = (done: number, goal: number) => Math.min(100, Math.round((done / goal) * 100));
  return {
    identity: pct(counts.identity, target.identity),
    visibility: pct(counts.visibility, target.visibility),
    value: pct(counts.value, target.value),
    accountability: pct(new Set(checkIns.map((checkIn) => checkIn.week)).size, programmeWeeks({ totalWeeks })),
  };
}

/** Everything the client dashboard needs, in one place. */
export async function loadClientWorkspace(userId: Types.ObjectId | string) {
  const [engagements, deliverables, checkIns, orders] = await Promise.all([
    Engagement.find({ userId, status: { $ne: "awaiting_payment" } }).sort({ createdAt: -1 }),
    Deliverable.find({ userId }).sort({ createdAt: -1 }),
    CheckIn.find({ userId }).sort({ week: 1 }),
    Order.find({ userId, status: "paid" }).sort({ paidAt: -1 }),
  ]);
  return { engagements, deliverables, checkIns, orders };
}

export async function getCoachDirectory() {
  const coaches = await User.find(
    { $or: [{ role: "coach" }, { role: "admin" }] },
    { firstName: 1, lastName: 1, email: 1, role: 1, isLeadCoach: 1, coachActive: 1 }
  ).sort({ isLeadCoach: -1, firstName: 1 });
  return coaches.map((coach) => ({
    id: String(coach._id),
    name: `${coach.firstName} ${coach.lastName}`.trim(),
    email: coach.email,
    role: coach.role as string,
    isLeadCoach: Boolean(coach.isLeadCoach),
    active: coach.coachActive !== false,
  }));
}
