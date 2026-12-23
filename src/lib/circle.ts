import { Types } from "mongoose";
import { accessClosesAt, graceStart } from "./circle-grace";
import { getOffer } from "./offers";
import { hasActivePaidAccess } from "./programs";
import { CircleCategory } from "../models/CirclePost";
import { Engagement } from "../models/Engagement";
import { Membership } from "../models/Membership";
import { User } from "../models/User";

export const CIRCLE_PRICE = getOffer("growth_circle").price;

export const CIRCLE_CATEGORY_LABELS: Record<CircleCategory, string> = {
  win: "Win",
  question: "Question",
  opportunity: "Opportunity",
  accountability: "Accountability",
  announcement: "Announcement",
};

export const CIRCLE_EVENT_LABELS: Record<string, string> = {
  group_coaching: "Group coaching",
  training: "Training",
  hot_seat: "Hot seat",
  networking: "Networking",
};

/** Categories members can post in. Announcements are for coaches. */
export const MEMBER_CATEGORIES: CircleCategory[] = ["win", "question", "opportunity", "accountability"];

export type CircleAccessKind = "team" | "member" | "programme" | "community" | "none";

type AccessUser = {
  _id: Types.ObjectId | string;
  role: string;
  coachActive?: boolean | null;
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
};

/**
 * Who can use the Growth Circle on the web:
 * - coaches and admins (they run it),
 * - paying members and anyone with complimentary months left, plus
 *   CIRCLE_GRACE_DAYS after their membership ends,
 * - Brand Build clients while their programme is running,
 * - existing paid community members.
 */
export async function getCircleAccess(user: AccessUser, now = new Date()) {
  const membership = await Membership.findOne({ userId: user._id });
  const accessEndsAt: Date | null = membership?.accessEndsAt ?? null;
  const base = {
    accessEndsAt,
    /** Members keep access for a few grace days after accessEndsAt, to renew. */
    accessClosesAt: accessEndsAt ? accessClosesAt(accessEndsAt) : null,
    inGrace: false,
    paidMonths: (membership?.paidMonths ?? 0) as number,
    complimentaryMonths: (membership?.complimentaryMonths ?? 0) as number,
  };

  // The whole team (coaches, mentors, community managers and support) uses the app for free.
  if (user.role === "admin" || (["coach", "mentor", "manager", "support"].includes(user.role) && user.coachActive !== false)) {
    return { ...base, hasAccess: true, kind: "team" as CircleAccessKind };
  }
  if (accessEndsAt && accessEndsAt.getTime() > now.getTime()) {
    return { ...base, hasAccess: true, kind: "member" as CircleAccessKind };
  }
  // Ended, but still inside the grace days: keep access while they renew.
  if (accessEndsAt && accessEndsAt.getTime() > graceStart(now).getTime()) {
    return { ...base, inGrace: true, hasAccess: true, kind: "member" as CircleAccessKind };
  }
  const inProgramme = await Engagement.exists({
    userId: user._id,
    offer: "brand_build",
    status: { $in: ["awaiting_booking", "booked", "in_progress"] },
    paidAt: { $ne: null },
  });
  if (inProgramme) return { ...base, hasAccess: true, kind: "programme" as CircleAccessKind };
  if (hasActivePaidAccess(user)) return { ...base, hasAccess: true, kind: "community" as CircleAccessKind };

  return { ...base, hasAccess: false, kind: "none" as CircleAccessKind };
}

export type CircleAccess = Awaited<ReturnType<typeof getCircleAccess>>;

/**
 * Their Growth Circle membership ended more than the grace days ago and they
 * haven't renewed. Team tasks and calls close for them. People who never paid
 * aren't "lapsed".
 */
export function isLapsed(access: CircleAccess) {
  return !access.hasAccess && access.accessEndsAt !== null;
}

/** Add calendar months, clamping to the end of shorter months (31 Jan + 1 → 28/29 Feb). */
export function addMonths(date: Date, months: number) {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/**
 * Extend a membership by `months`, starting from whichever is later: now, or
 * the current end date (so renewing early never loses days). Uses an
 * optimistic check on `accessEndsAt` so concurrent extensions can't overwrite
 * each other.
 */
async function extendMembership(
  userId: Types.ObjectId | string,
  months: number,
  options: { paid: boolean; grantFrom?: Types.ObjectId | string; now?: Date }
) {
  const now = options.now ?? new Date();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const current = await Membership.findOneAndUpdate(
      { userId },
      { $setOnInsert: { userId, startedAt: now } },
      { upsert: true, new: true }
    );
    if (options.grantFrom && current.grantedFrom.some((id: Types.ObjectId) => String(id) === String(options.grantFrom))) {
      return { membership: current, extended: false };
    }

    const from = current.accessEndsAt && current.accessEndsAt.getTime() > now.getTime() ? current.accessEndsAt : now;
    const update: Record<string, unknown> = {
      $set: {
        accessEndsAt: addMonths(from, months),
        ...(options.paid ? { lastPaidAt: now } : {}),
        // A new period starts: allow its renewal reminders to go out.
        emailsSent: [],
      },
      $inc: options.paid ? { paidMonths: months } : { complimentaryMonths: months },
    };
    if (options.grantFrom) update.$push = { grantedFrom: options.grantFrom };

    const result = await Membership.updateOne(
      {
        _id: current._id,
        accessEndsAt: current.accessEndsAt ?? null,
        ...(options.grantFrom ? { grantedFrom: { $ne: options.grantFrom } } : {}),
      },
      update
    );
    if (result.modifiedCount === 1) {
      return { membership: await Membership.findById(current._id), extended: true };
    }
  }
  throw new Error("Could not update the Growth Circle membership. Try again.");
}

export function addPaidCircleMonth(userId: Types.ObjectId | string, now = new Date(), months = 1) {
  return extendMembership(userId, months, { paid: true, now });
}

/** Brand Build includes Growth Circle months, granted once per engagement. */
export function grantIncludedCircleMonths(
  userId: Types.ObjectId | string,
  engagementId: Types.ObjectId | string,
  months: number,
  now = new Date()
) {
  return extendMembership(userId, months, { paid: false, grantFrom: engagementId, now });
}

/** Lead coach or admin gifts months (sponsorships, partners, goodwill). */
export function giftCircleMonths(userId: Types.ObjectId | string, months: number, now = new Date()) {
  return extendMembership(userId, months, { paid: false, now });
}

type Author = { _id: unknown; firstName: string; lastName: string; role: string; isLeadCoach?: boolean | null; profileImageUrl?: string };

export function toCircleAuthor(author: Author | null | undefined) {
  if (!author) return { id: "", name: "Former member", badge: "", imageUrl: "" };
  const badge = author.role === "admin" ? "Team" : author.role === "coach" ? (author.isLeadCoach ? "Founder" : "Coach") : "";
  return {
    id: String(author._id),
    name: `${author.firstName} ${author.lastName.slice(0, 1)}.`.trim(),
    badge,
    imageUrl: author.profileImageUrl ?? "",
  };
}

export async function loadAuthors(ids: unknown[]) {
  const unique = [...new Set(ids.map(String))].filter((id) => Types.ObjectId.isValid(id));
  const users = await User.find(
    { _id: { $in: unique } },
    { firstName: 1, lastName: 1, role: 1, isLeadCoach: 1, profileImageUrl: 1 }
  );
  return new Map(users.map((user) => [String(user._id), toCircleAuthor(user)]));
}

export function isCircleModerator(user: { role: string; coachActive?: boolean | null }) {
  return user.role === "admin" || (user.role === "coach" && user.coachActive !== false);
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
