import { Types } from "mongoose";
import { DELETE as deleteComment } from "../../src/app/api/app/v1/library/[slug]/comments/[id]/route";
import { GET as listComments, POST as postComment } from "../../src/app/api/app/v1/library/[slug]/comments/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { saveLibraryItem } from "../../src/lib/catalogue/admin";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { getLeaderboard, leaderScore } from "../../src/lib/leaderboard";
import { LibraryComment } from "../../src/models/LibraryComment";
import { Membership } from "../../src/models/Membership";
import { PointsEntry } from "../../src/models/PointsEntry";
import { Task } from "../../src/models/Task";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));

const DAY = 24 * 60 * 60 * 1000;

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const json = async (response: Response) => (await response.json()).data;

async function person({ member = false, role = "student" } = {}) {
  const user = await createStudent({ emailVerified: true, track: "consulting", role });
  if (member) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, id: String(user._id), token: accessToken };
}

async function lead() {
  return User.create({ firstName: "Precious", lastName: "Evans", email: `lead${Math.random()}@example.com`, passwordHash: "x", phone: "0", role: "coach", isLeadCoach: true, emailVerified: true });
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("library comments", () => {
  it("lets people who can open it read and post; writers and the team remove", async () => {
    const coach = await lead();
    await saveLibraryItem(coach, { title: "Show Up Talk", type: "video", access: "members", fileUrl: "https://files.example/talk.mp4", published: "on" });
    const list = async (token: string) => json(await listComments(authed("/x", "GET", token), { params: Promise.resolve({ slug: "show-up-talk" }) }));
    const post = (token: string, text: unknown) => postComment(authed("/x", "POST", token, { text }), { params: Promise.resolve({ slug: "show-up-talk" }) });
    const remove = (token: string, id: string) => deleteComment(authed("/x", "DELETE", token), { params: Promise.resolve({ slug: "show-up-talk", id }) });

    const ada = await person({ member: true });
    const bola = await person({ member: true });
    const free = await person();

    // Not a member: can't see or post.
    expect(await list(free.token)).toMatchObject({ comments: [], canComment: false });
    expect((await post(free.token, "Hi")).status).toBe(403);
    // Empty and too long are refused.
    expect((await post(ada.token, "   ")).status).toBe(400);
    expect((await post(ada.token, "x".repeat(1001))).status).toBe(400);

    const first = await post(ada.token, "  This changed how I plan my week.  ");
    expect(first.status).toBe(201);
    const mine = await json(first);
    expect(mine).toMatchObject({ text: "This changed how I plan my week.", mine: true, canDelete: true });
    await post(bola.token, "Same here");

    const seen = await list(bola.token);
    expect(seen.total).toBe(2);
    expect(seen.comments.map((c: { text: string }) => c.text)).toEqual(["Same here", "This changed how I plan my week."]);
    const adaComment = seen.comments[1];
    expect(adaComment).toMatchObject({ mine: false, canDelete: false });

    // Bola can't remove Ada's; Ada can.
    expect((await remove(bola.token, adaComment.id)).status).toBe(403);
    expect((await remove(ada.token, adaComment.id)).status).toBe(204);
    expect((await list(bola.token)).total).toBe(1);
    expect(await LibraryComment.exists({ _id: adaComment.id, deletedAt: { $ne: null } })).toBeTruthy();

    // The team can remove anyone's.
    const admin = await person({ role: "admin" });
    const left = (await list(admin.token)).comments[0];
    expect(left.canDelete).toBe(true);
    expect((await remove(admin.token, left.id)).status).toBe(204);
    expect((await list(ada.token)).total).toBe(0);
  }, 30_000);

  it("pages back 30 at a time", async () => {
    const coach = await lead();
    const item = await saveLibraryItem(coach, { title: "Free Talk", type: "video", access: "free", fileUrl: "https://files.example/f.mp4", published: "on" });
    const ada = await person();
    const base = Date.now() - 1000 * 60;
    await LibraryComment.insertMany(
      Array.from({ length: 35 }, (_, i) => ({ itemId: item._id, userId: ada.user._id, text: `c${i}`, createdAt: new Date(base + i * 1000) }))
    );
    const page1 = await json(await listComments(authed("/x", "GET", ada.token), { params: Promise.resolve({ slug: "free-talk" }) }));
    expect(page1.comments).toHaveLength(30);
    expect(page1.comments[0].text).toBe("c34");
    expect(page1.nextBefore).toBeTruthy();
    const page2 = await json(
      await listComments(authed(`/x?before=${encodeURIComponent(page1.nextBefore)}`, "GET", ada.token), { params: Promise.resolve({ slug: "free-talk" }) })
    );
    expect(page2.comments.map((c: { text: string }) => c.text)).toEqual(["c4", "c3", "c2", "c1", "c0"]);
    expect(page2.nextBefore).toBeNull();
  }, 30_000);
});

describe("leaderboard", () => {
  it("weighs growth score 70% and points 30%", () => {
    expect(leaderScore(100, 0, 0)).toBe(70);
    expect(leaderScore(0, 500, 500)).toBe(30);
    expect(leaderScore(50, 250, 500)).toBe(50);
  });

  it("ranks members by score and points, leaving out the team and deleted accounts", async () => {
    const now = new Date();
    const today = lagosDay(now);
    const goalId = new Types.ObjectId();
    const steady = await createStudent({ firstName: "Steady" });
    const earner = await createStudent({ firstName: "Earner" });
    const idle = await createStudent({ firstName: "Idle" });
    const gone = await createStudent({ firstName: "Gone", deletedAt: now });
    const staff = await createStudent({ firstName: "Staff", role: "admin" });

    // Steady finished every task for the last 14 days; Earner half of them.
    const tasks = [];
    for (let i = 0; i < 14; i += 1) {
      const day = addDays(today, -i);
      tasks.push({ userId: steady._id, goalId, day, title: "Post", done: true });
      tasks.push({ userId: earner._id, goalId, day, title: "Post", done: i % 2 === 0 });
      tasks.push({ userId: gone._id, goalId, day, title: "Post", done: true });
      tasks.push({ userId: staff._id, goalId, day, title: "Post", done: true });
    }
    await Task.insertMany(tasks);
    await PointsEntry.insertMany([
      { userId: earner._id, amount: 400, reason: "adjustment", key: "a1", day: today },
      { userId: steady._id, amount: 100, reason: "tasks_day", key: "t1", day: today },
      { userId: steady._id, amount: 900, reason: "checkout_returned", key: "r1", day: today },
      { userId: idle._id, amount: 50, reason: "tasks_day", key: "t2", day: today },
      { userId: idle._id, amount: 300, reason: "tasks_day", key: "old", day: addDays(today, -60), createdAt: new Date(now.getTime() - 60 * DAY) },
    ]);
    await User.updateOne({ _id: earner._id }, { $set: { pointsBalance: 400 } });

    const board = await getLeaderboard({ period: "30d" }, now);
    const names = board.rows.map((r) => r.name.split(" ")[0]);
    expect(names).toEqual(["Steady", "Earner", "Idle"]);
    const [s, e, i] = board.rows;
    expect(s.growthScore).toBe(100);
    expect(s.streak).toBe(14);
    expect(s.points).toBe(100); // refunded checkout points don't count
    expect(e.points).toBe(400);
    expect(e.balance).toBe(400);
    expect(board.topPoints).toBe(400);
    expect(s.leaderScore).toBe(leaderScore(100, 100, 400));
    expect(i.points).toBe(50); // 60-day-old points are outside 30 days
    expect(s.rank).toBe(1);

    const byPoints = await getLeaderboard({ period: "all", sort: "points" }, now);
    expect(byPoints.rows[0].name).toMatch(/^Earner/);
    expect(byPoints.rows.find((r) => r.name.startsWith("Idle"))!.points).toBe(350);
  }, 30_000);
});
