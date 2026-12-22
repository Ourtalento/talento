import { Types } from "mongoose";
import { Goal } from "../models/Goal";
import { MentorBooking } from "../models/MentorBooking";
import { User } from "../models/User";

const DAY = 86_400_000;

/**
 * One mentor's calls: everything coming up, and the last 30 days, with who
 * it's with and what they're working towards, so the mentor arrives ready.
 */
export async function mentorCalls(mentorId: Types.ObjectId | string, now = new Date()) {
  const bookings = await MentorBooking.find({ mentorId, startsAt: { $gte: new Date(now.getTime() - 30 * DAY) } })
    .sort({ startsAt: 1 })
    .limit(200)
    .lean<
      {
        _id: Types.ObjectId;
        userId: Types.ObjectId;
        minutes: number;
        startsAt: Date;
        endsAt: Date;
        status: string;
        meetingUrl: string;
        kickoff: boolean;
        rating?: number | null;
        review?: string;
        actionItems: string[];
      }[]
    >();
  const memberIds = [...new Set(bookings.map((b) => String(b.userId)))];
  const [members, goals] = await Promise.all([
    User.find({ _id: { $in: memberIds } }, { firstName: 1, lastName: 1, username: 1, profileImageUrl: 1 }).lean<
      { _id: Types.ObjectId; firstName: string; lastName: string; username?: string; profileImageUrl?: string }[]
    >(),
    Goal.find({ userId: { $in: memberIds }, status: "active" }, { userId: 1, title: 1 }).sort({ createdAt: -1 }).lean<{ userId: Types.ObjectId; title: string }[]>(),
  ]);
  const memberOf = new Map(members.map((m) => [String(m._id), m]));
  const goalsOf = new Map<string, string[]>();
  for (const g of goals) goalsOf.set(String(g.userId), [...(goalsOf.get(String(g.userId)) ?? []), g.title]);

  const calls = bookings.map((b) => {
    const member = memberOf.get(String(b.userId));
    return {
      id: String(b._id),
      member: {
        id: String(b.userId),
        name: member ? `${member.firstName} ${member.lastName}`.trim() : "Former member",
        username: member?.username ?? "",
        photoUrl: member?.profileImageUrl ?? "",
      },
      goals: goalsOf.get(String(b.userId)) ?? [],
      minutes: b.minutes,
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt.toISOString(),
      status: b.status as "booked" | "cancelled",
      past: b.endsAt.getTime() < now.getTime(),
      meetingUrl: b.status === "booked" ? b.meetingUrl : "",
      kickoff: Boolean(b.kickoff),
      rating: b.rating ?? null,
      review: b.review ?? "",
      actionItems: b.actionItems ?? [],
    };
  });
  return {
    upcoming: calls.filter((c) => !c.past && c.status === "booked"),
    past: calls.filter((c) => c.past || c.status === "cancelled").reverse(),
  };
}
export type MentorCall = Awaited<ReturnType<typeof mentorCalls>>["upcoming"][number];
