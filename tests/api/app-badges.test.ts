import { Types } from "mongoose";
import { GET as badgesRoute } from "../../src/app/api/app/v1/badges/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { getBadges, levelFor } from "../../src/lib/badges";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { Goal } from "../../src/models/Goal";
import { Membership } from "../../src/models/Membership";
import { MentorBooking } from "../../src/models/MentorBooking";
import { Message } from "../../src/models/Message";
import { Task } from "../../src/models/Task";
import { WeeklyCheckIn } from "../../src/models/WeeklyCheckIn";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));

const DAY = 24 * 60 * 60 * 1000;

async function member() {
  const user = await createStudent({ emailVerified: true, track: "consulting" });
  await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken };
}

const byId = (data: Awaited<ReturnType<typeof getBadges>>) => new Map(data.badges.map((b) => [b.id, b]));

describe("App badges", () => {
  beforeEach(resetDatabase);
  afterAll(disconnectDatabase);

  it("needs a signed-in member", async () => {
    expect((await badgesRoute(new Request("http://localhost/api/app/v1/badges"))).status).toBe(401);
  });

  it("gives a brand-new member no badges at all", async () => {
    const { token } = await member();
    const response = await badgesRoute(
      new Request("http://localhost/api/app/v1/badges", { headers: { Authorization: `Bearer ${token}` } })
    );
    expect(response.status).toBe(200);
    const data = (await response.json()).data;
    expect(data.earned).toBe(0);
    expect(data.total).toBe(9);
    expect(data.badges.every((b: { earned: boolean; earnedAt: unknown }) => !b.earned && b.earnedAt === null)).toBe(true);
    expect(data.level).toEqual({ number: 1, name: "Getting started", nextAt: 2 });
  });

  it("earns each badge only from the member's real activity", async () => {
    const { user } = await member();
    const other = await createStudent({ email: "other@example.test" });
    const conversationId = new Types.ObjectId();
    const goal = await Goal.create({ userId: user._id, title: "Grow on LinkedIn" });
    const today = lagosDay();

    // 8 finished days in a row, ending yesterday.
    for (let i = 1; i <= 8; i += 1) {
      await Task.create({ userId: user._id, goalId: goal._id, day: addDays(today, -i), title: `T${i}`, done: true });
    }
    // A weekly commit they posted, and 3 cheers they gave (not enough for Cheerleader).
    await Message.create({ conversationId, authorId: user._id, kind: "commit", text: "Post 3 times" });
    for (let i = 0; i < 3; i += 1) {
      await Message.create({ conversationId, authorId: other._id, kind: "commit", text: `c${i}`, cheerUserIds: [user._id] });
    }
    // One call that happened, and one no-show that doesn't count.
    const call = { userId: user._id, mentorId: other._id, minutes: 30, creditMonth: today.slice(0, 7) };
    await MentorBooking.create({ ...call, startsAt: new Date(Date.now() - 3 * DAY), endsAt: new Date(Date.now() - 3 * DAY + 1_800_000), outcome: "no_show" });
    let badges = byId(await getBadges(user._id));
    expect(badges.get("first-call")?.earned).toBe(false);
    await MentorBooking.create({ ...call, startsAt: new Date(Date.now() - 2 * DAY), endsAt: new Date(Date.now() - 2 * DAY + 1_800_000) });
    // A call still in the future doesn't count either.
    await MentorBooking.create({ ...call, startsAt: new Date(Date.now() + DAY), endsAt: new Date(Date.now() + DAY + 1_800_000) });
    // Two Sunday check-ins (Pod player needs four).
    for (const weekOf of ["2026-12-13", "2026-12-20"]) {
      await WeeklyCheckIn.create({ userId: user._id, weekOf, mood: "good", energy: "steady" });
    }

    const data = await getBadges(user._id);
    badges = byId(data);
    expect(badges.get("first-commit")?.earned).toBe(true);
    expect(badges.get("first-commit")?.earnedAt).toEqual(expect.any(String));
    expect(badges.get("streak-7")?.earned).toBe(true);
    expect(badges.get("streak-7")?.earnedAt?.slice(0, 10)).toBe(addDays(today, -2));
    expect(badges.get("streak-30")).toMatchObject({ earned: false, progress: { done: 8, total: 30 } });
    expect(badges.get("first-call")?.earned).toBe(true);
    expect(badges.get("pod-player")).toMatchObject({ earned: false, progress: { done: 2, total: 4 } });
    expect(badges.get("cheerleader")).toMatchObject({ earned: false, progress: { done: 3, total: 25 } });
    expect(badges.get("goal-crusher")?.earned).toBe(false);
    expect(badges.get("bookworm")?.earned).toBe(false);
    expect(badges.get("early-bird")?.earned).toBe(false);
    expect(data.earned).toBe(3);
    expect(data.level.number).toBe(2);

    // The other member posted commits, so only their own First commit counts for them.
    const theirs = await getBadges(other._id);
    expect(theirs.badges.filter((b) => b.earned).map((b) => b.id)).toEqual(["first-commit"]);
  });

  it("counts goals completed and early ticks (before 8 AM Lagos)", async () => {
    const { user } = await member();
    const goal = await Goal.create({ userId: user._id, title: "Done goal", status: "completed" });
    for (let i = 0; i < 10; i += 1) {
      // 06:30 Lagos is 05:30 UTC.
      const day = addDays(lagosDay(), -(i + 1));
      await Task.create({ userId: user._id, goalId: goal._id, day, title: `E${i}`, done: true, doneAt: new Date(`${day}T05:30:00Z`) });
    }
    // A tick at 09:00 Lagos doesn't count.
    const late = addDays(lagosDay(), -20);
    await Task.create({ userId: user._id, goalId: goal._id, day: late, title: "Late", done: true, doneAt: new Date(`${late}T08:00:00Z`) });
    const badges = byId(await getBadges(user._id));
    expect(badges.get("goal-crusher")?.earned).toBe(true);
    expect(badges.get("early-bird")).toMatchObject({ earned: true, progress: { done: 10, total: 10 } });
  });

  it("names the level from badges earned", () => {
    expect(levelFor(0)).toEqual({ number: 1, name: "Getting started", nextAt: 2 });
    expect(levelFor(4)).toEqual({ number: 3, name: "Consistent", nextAt: 7 });
    expect(levelFor(9)).toEqual({ number: 4, name: "Unstoppable", nextAt: null });
  });
});
