import { GET as growthRoute } from "../../src/app/api/app/v1/growth/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { getGrowth, longestStreak } from "../../src/lib/growth";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { getProgress } from "../../src/lib/progress";
import { Goal } from "../../src/models/Goal";
import { Membership } from "../../src/models/Membership";
import { MentorBooking } from "../../src/models/MentorBooking";
import { Task } from "../../src/models/Task";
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

async function task(userId: unknown, goalId: unknown, day: string, done: boolean) {
  await Task.create({ userId, goalId, day, title: `Task ${day}`, minutes: 30, done });
}

describe("App growth dashboard", () => {
  beforeEach(resetDatabase);
  afterAll(disconnectDatabase);

  it("needs a signed-in member and a known range", async () => {
    expect((await growthRoute(new Request("http://localhost/api/app/v1/growth"))).status).toBe(401);
    const { token } = await member();
    const bad = await growthRoute(
      new Request("http://localhost/api/app/v1/growth?range=1y", { headers: { Authorization: `Bearer ${token}` } })
    );
    expect(bad.status).toBe(400);
  });

  it("is empty, not made up, for a brand-new member", async () => {
    const { token } = await member();
    const response = await growthRoute(
      new Request("http://localhost/api/app/v1/growth", { headers: { Authorization: `Bearer ${token}` } })
    );
    expect(response.status).toBe(200);
    const data = (await response.json()).data;
    expect(data.range).toBe("30d");
    expect(data.score).toBe(0);
    expect(data.streaks).toEqual({ current: 0, longest: 0 });
    expect(data.goals).toEqual([]);
    expect(data.completion.overall).toBeNull();
    expect(data.community).toEqual({ cheersGiven: 0, cheersReceived: 0, resourcesFinished: 0, mentorSessions: 0 });
    expect(data.activity).toHaveLength(35);
  });

  it("matches Home's score and streak, and counts real tasks, goals and calls", async () => {
    const { user } = await member();
    const goal = await Goal.create({ userId: user._id, title: "Launch my brand", timeframeMonths: 6 });
    const today = lagosDay();
    // Three finished days, then a missed one 5 days ago, then two finished days before that.
    for (let i = 1; i <= 3; i += 1) await task(user._id, goal._id, addDays(today, -i), true);
    await task(user._id, goal._id, addDays(today, -4), false);
    await task(user._id, goal._id, addDays(today, -5), true);
    await task(user._id, goal._id, addDays(today, -6), true);
    // Today's open task doesn't count against them yet.
    await task(user._id, goal._id, today, false);
    await MentorBooking.create({
      userId: user._id,
      mentorId: user._id,
      minutes: 30,
      creditMonth: today.slice(0, 7),
      startsAt: new Date(Date.now() - 2 * DAY),
      endsAt: new Date(Date.now() - 2 * DAY + 30 * 60 * 1000),
    });

    const growth = await getGrowth(user._id, "7d");
    const progress = await getProgress(user._id);
    expect(growth.score).toBe(progress.score);
    expect(growth.weeklyChange).toBe(progress.weeklyChange);
    expect(growth.streaks.current).toBe(3);
    expect(growth.streaks.longest).toBe(3);
    expect(growth.completion).toMatchObject({ done: 5, total: 6 });
    expect(growth.goals).toEqual([
      expect.objectContaining({ title: "Launch my brand", doneTasks: 5, totalTasks: 6, monthNumber: 1, totalMonths: 6, status: "on-track" }),
    ]);
    expect(growth.community.mentorSessions).toBe(1);
    expect(growth.activity.at(-2)).toEqual({ day: addDays(today, -1), level: 3 });
    expect(growth.parts.map((p) => p.weight)).toEqual([0.7, 0.3]);
  });

  it("finds the longest streak across a gap", () => {
    const today = "2026-12-20";
    const totals = new Map([
      ["2026-12-01", { total: 1, done: 1 }],
      ["2026-12-02", { total: 1, done: 1 }],
      ["2026-12-03", { total: 1, done: 1 }],
      ["2026-12-04", { total: 1, done: 1 }],
      ["2026-12-05", { total: 1, done: 0 }],
      ["2026-12-19", { total: 1, done: 1 }],
    ]);
    expect(longestStreak(totals, "2026-12-01", today)).toBe(4);
  });
});
