import { getCircleAccess, isLapsed } from "./circle";
import type { Types } from "mongoose";
import { AppApiError } from "./app-auth";
import { Engagement } from "../models/Engagement";
import { Goal } from "../models/Goal";
import { MentorBooking } from "../models/MentorBooking";
import { MentorProfile } from "../models/MentorProfile";
import { User } from "../models/User";

type Id = Types.ObjectId | string;

export function toAppGoal(goal: {
  _id: unknown;
  title: string;
  focus?: string | null;
  timeframeMonths?: number | null;
  weeklyHours?: string | null;
  milestones?: { month?: number | null; title?: string | null; summary?: string | null }[];
  status: string;
  createdBy?: { kind?: string | null } | null;
  createdAt?: Date | null;
}) {
  return {
    id: String(goal._id),
    title: goal.title,
    focus: goal.focus ?? "",
    timeframeMonths: goal.timeframeMonths ?? 6,
    weeklyHours: goal.weeklyHours ?? "",
    milestones: (goal.milestones ?? []).map((m) => ({ month: m.month ?? 1, title: m.title ?? "", summary: m.summary ?? "" })),
    status: goal.status as "active" | "completed" | "archived",
    createdBy: (goal.createdBy?.kind ?? "user") as "user" | "team" | "mentor",
    startedAt: goal.createdAt ?? null,
  };
}

export function toAppTask(task: {
  _id: unknown;
  goalId: unknown;
  day: string;
  title: string;
  minutes: number;
  tip?: string | null;
  startTime?: string | null;
  dueTime?: string | null;
  details?: string | null;
  done: boolean;
  createdBy?: { kind?: string | null } | null;
}) {
  return {
    id: String(task._id),
    goalId: String(task.goalId),
    day: task.day,
    title: task.title,
    minutes: task.minutes,
    tip: task.tip ?? "",
    startTime: task.startTime ?? null,
    dueTime: task.dueTime ?? null,
    details: task.details ?? "",
    done: task.done,
    createdBy: (task.createdBy?.kind ?? "user") as "user" | "team" | "mentor",
  };
}

/** The member's main goal: the newest active one. */
export async function getActiveGoal(userId: Id) {
  return Goal.findOne({ userId, status: "active" }).sort({ createdAt: -1 });
}

type MentorUser = { _id: unknown; firstName: string; lastName: string; profileImageUrl?: string | null };
type Profile = {
  userId: unknown;
  headline?: string | null;
  bio?: string | null;
  expertise?: string[];
  tags?: string[];
  languages?: string[];
  callTypes?: { minutes: number; credits?: number | null; description?: string | null }[];
  isKickoffMentor?: boolean | null;
};

/** Average rating and count from rated calls, per mentor. */
export async function mentorRatings(mentorIds: unknown[]) {
  const rows = await MentorBooking.aggregate<{ _id: unknown; rating: number; count: number }>([
    { $match: { mentorId: { $in: mentorIds }, rating: { $ne: null } } },
    { $group: { _id: "$mentorId", rating: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { rating: Math.round(r.rating * 10) / 10, count: r.count }]));
}

export function toAppMentor(profile: Profile, user: MentorUser, rating?: { rating: number; count: number }) {
  return {
    id: String(user._id),
    name: `${user.firstName} ${user.lastName}`.trim(),
    imageUrl: user.profileImageUrl ?? "",
    role: profile.headline ?? "",
    about: profile.bio ?? "",
    expertise: profile.expertise ?? [],
    tags: profile.tags ?? [],
    languages: profile.languages ?? [],
    rating: rating?.rating ?? null,
    reviewCount: rating?.count ?? 0,
    isKickoffMentor: Boolean(profile.isKickoffMentor),
    callTypes: (profile.callTypes ?? [])
      .map((c) => ({ minutes: c.minutes, credits: c.credits ?? 1, description: c.description ?? "" }))
      .sort((a, b) => a.minutes - b.minutes),
  };
}

/** Published mentors, with their coach accounts, ready for the app. */
export async function listAppMentors(filter: Record<string, unknown> = {}) {
  const profiles = await MentorProfile.find({ published: true, ...filter }).lean<Profile[]>();
  const users = await User.find({
    _id: { $in: profiles.map((p) => p.userId) },
    role: { $in: ["coach", "mentor", "admin"] },
    coachActive: { $ne: false },
  }).lean<MentorUser[]>();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const ratings = await mentorRatings(users.map((u) => u._id));
  return profiles.flatMap((p) => {
    const user = byId.get(String(p.userId));
    return user ? [toAppMentor(p, user, ratings.get(String(user._id)))] : [];
  });
}

export function toAppBooking(booking: {
  _id: unknown;
  mentorId: unknown;
  minutes: number;
  credits: number;
  startsAt: Date;
  endsAt: Date;
  meetingUrl?: string | null;
  status: string;
  creditsRefunded?: boolean | null;
  kickoff?: boolean | null;
  rating?: number | null;
  review?: string | null;
  actionItems?: string[];
}) {
  return {
    id: String(booking._id),
    mentorId: String(booking.mentorId),
    minutes: booking.minutes,
    credits: booking.credits,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    meetingUrl: booking.meetingUrl ?? "",
    status: booking.status as "booked" | "cancelled",
    creditsRefunded: Boolean(booking.creditsRefunded),
    kickoff: Boolean(booking.kickoff),
    rating: booking.rating ?? null,
    review: booking.review ?? "",
    actionItems: booking.actionItems ?? [],
  };
}

/** Cancelling more than this far ahead gives the credits back. */
export const FREE_CANCEL_MS = 24 * 60 * 60 * 1000;

/** People a coach may set goals and tasks for: anyone they've had a call or programme with. */
export async function menteeIdsOf(coachId: Id) {
  const [fromCalls, fromProgrammes] = await Promise.all([
    MentorBooking.distinct("userId", { mentorId: coachId }),
    Engagement.distinct("userId", { coachId }),
  ]);
  return [...new Set([...fromCalls, ...fromProgrammes].map(String))];
}

const DUE_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Reads an optional "HH:mm" due time; null clears it. */
/** A start and end time on the same day: the start must come first. */
export function readTimeRange(start: unknown, end: unknown) {
  const startTime = readDueTime(start);
  const dueTime = readDueTime(end);
  if (startTime && dueTime && startTime >= dueTime) throw new AppApiError("The end time must be after the start time.", 400);
  return { startTime, dueTime };
}

export function readDueTime(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !DUE_TIME.test(value)) throw new AppApiError("Pick a time like 17:00.", 400);
  return value;
}

/**
 * Which of a member's tasks they can see. Tasks the team set come with the
 * Growth Circle, so they hide once a membership has ended and its grace days
 * are over. Their own tasks and tasks from mentors always show.
 */
export async function visibleTaskFilter(user: Parameters<typeof getCircleAccess>[0]): Promise<Record<string, unknown>> {
  if (!isLapsed(await getCircleAccess(user))) return {};
  return { "createdBy.kind": { $ne: "team" } };
}
