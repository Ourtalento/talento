import { POST as createBooking, GET as listBookings } from "../../src/app/api/app/v1/bookings/route";
import { POST as cancelBooking } from "../../src/app/api/app/v1/bookings/[id]/cancel/route";
import { POST as rescheduleBooking } from "../../src/app/api/app/v1/bookings/[id]/reschedule/route";
import { POST as rateBooking } from "../../src/app/api/app/v1/bookings/[id]/rate/route";
import { POST as checkIn, GET as listCheckIns } from "../../src/app/api/app/v1/check-ins/route";
import { PATCH as patchGoal } from "../../src/app/api/app/v1/goals/[id]/route";
import { POST as createGoal } from "../../src/app/api/app/v1/goals/route";
import { GET as getMentor } from "../../src/app/api/app/v1/mentors/[id]/route";
import { GET as listMentors } from "../../src/app/api/app/v1/mentors/route";
import { GET as getSlots } from "../../src/app/api/app/v1/mentors/[id]/slots/route";
import { GET as getProgressRoute } from "../../src/app/api/app/v1/progress/route";
import { POST as submitProof } from "../../src/app/api/app/v1/proofs/route";
import { DELETE as deleteTask, PATCH as patchTask } from "../../src/app/api/app/v1/tasks/[id]/route";
import { POST as moveUnfinished } from "../../src/app/api/app/v1/tasks/move-unfinished/route";
import { POST as createTask, GET as listTasks } from "../../src/app/api/app/v1/tasks/route";
import { GET as today } from "../../src/app/api/app/v1/today/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { notifyBooking } from "../../src/lib/booking-notify";
import { lagosTime } from "../../src/lib/booking-slots";
import { addDays, lagosDay, lagosMonth } from "../../src/lib/lagos-time";
import { getProgress } from "../../src/lib/progress";
import { deleteProofFiles } from "../../src/lib/proof-storage";
import { deleteReviewedProofFiles } from "../../src/lib/proofs";
import { CallCreditGrant } from "../../src/models/CallCreditGrant";
import { Goal } from "../../src/models/Goal";
import { Membership } from "../../src/models/Membership";
import { MentorBooking } from "../../src/models/MentorBooking";
import { MentorProfile } from "../../src/models/MentorProfile";
import { ProofSubmission } from "../../src/models/ProofSubmission";
import { Task } from "../../src/models/Task";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/booking-notify", () => ({
  ...jest.requireActual("../../src/lib/booking-notify"),
  notifyBooking: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/proof-storage", () => ({
  ...jest.requireActual("../../src/lib/proof-storage"),
  deleteProofFiles: jest.fn(),
  proofFileUrl: jest.fn(() => "https://files.example/signed"),
}));

const DAY = 24 * 60 * 60 * 1000;
const fetchMock = jest.fn();

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });

async function member({ paid = true } = {}) {
  const user = await createStudent({ emailVerified: true, track: "consulting" });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken };
}

async function mentor() {
  const user = await User.create({
    firstName: "Precious",
    lastName: "Evans",
    email: `coach${Math.random()}@example.com`,
    passwordHash: "hashed-password",
    phone: "08000000000",
    role: "coach",
    emailVerified: true,
  });
  await MentorProfile.create({
    userId: user._id,
    headline: "Career coach",
    bio: "Ten years in hiring.",
    expertise: ["career"],
    callTypes: [
      { minutes: 30, credits: 1 },
      { minutes: 60, credits: 2 },
    ],
    meetingUrl: "https://meet.google.com/abc",
    // Open every day, 08:00 to 20:00 Lagos time.
    availability: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "08:00", end: "20:00" })),
    isKickoffMentor: true,
    published: true,
  });
  return user;
}

async function data(response: Response) {
  return (await response.json()).data;
}

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

beforeEach(async () => {
  await resetDatabase();
  fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify({ data: [] })));
  jest.mocked(notifyBooking).mockClear();
  jest.mocked(deleteProofFiles).mockReset().mockResolvedValue(undefined);
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("goals and tasks", () => {
  it("creates a goal, adds today's tasks and shows them on Home", async () => {
    const { token } = await member();
    const goalRes = await createGoal(authed("/api/app/v1/goals", "POST", token, { title: "Land a remote job", timeframeMonths: 6 }));
    expect(goalRes.status).toBe(201);
    const { goal } = await data(goalRes);
    expect(goal).toMatchObject({ title: "Land a remote job", createdBy: "user", status: "active" });

    const taskRes = await createTask(authed("/api/app/v1/tasks", "POST", token, { title: "Update CV", minutes: 45 }));
    expect(taskRes.status).toBe(201);
    const { task } = await data(taskRes);
    expect(task).toMatchObject({ goalId: goal.id, day: lagosDay(), minutes: 45, done: false });

    const home = await data(await today(authed("/api/app/v1/today", "GET", token)));
    expect(home.goal.id).toBe(goal.id);
    expect(home.tasks).toHaveLength(1);
    expect(home.progress).toMatchObject({ streakDays: 0 });
  });

  it("needs a goal before tasks, and keeps team tasks from being deleted", async () => {
    const { user, token } = await member();
    expect((await createTask(authed("/api/app/v1/tasks", "POST", token, { title: "x" }))).status).toBe(409);

    const goal = await Goal.create({ userId: user._id, title: "Grow my brand", createdBy: { kind: "team" } });
    const teamTask = await Task.create({ userId: user._id, goalId: goal._id, day: lagosDay(), title: "Post on LinkedIn", createdBy: { kind: "team" } });
    expect((await deleteTask(authed("/x", "DELETE", token), params(String(teamTask._id)))).status).toBe(403);

    const done = await patchTask(authed("/x", "PATCH", token, { done: true, title: "renamed" }), params(String(teamTask._id)));
    expect((await data(done)).task).toMatchObject({ done: true, title: "Post on LinkedIn" });
  });

  it("refuses to tick off tasks from days that have passed", async () => {
    const { user, token } = await member();
    const goal = await Goal.create({ userId: user._id, title: "Goal" });
    const old = await Task.create({ userId: user._id, goalId: goal._id, day: addDays(lagosDay(), -3), title: "Old" });
    expect((await patchTask(authed("/x", "PATCH", token, { done: true }), params(String(old._id)))).status).toBe(409);
  });

  it("only shows a member their own tasks", async () => {
    const a = await member();
    const b = await member();
    const goal = await Goal.create({ userId: a.user._id, title: "Goal" });
    const task = await Task.create({ userId: a.user._id, goalId: goal._id, day: lagosDay(), title: "Mine" });
    expect((await patchTask(authed("/x", "PATCH", b.token, { done: true }), params(String(task._id)))).status).toBe(404);
    const listed = await data(await listTasks(authed("/api/app/v1/tasks", "GET", b.token)));
    expect(listed.tasks).toHaveLength(0);
  });

  it("moves unfinished tasks to tomorrow", async () => {
    const { user, token } = await member();
    const goal = await Goal.create({ userId: user._id, title: "Goal" });
    await Task.create([
      { userId: user._id, goalId: goal._id, day: lagosDay(), title: "Done", done: true },
      { userId: user._id, goalId: goal._id, day: lagosDay(), title: "Not yet" },
    ]);
    const result = await data(await moveUnfinished(authed("/x", "POST", token)));
    expect(result).toEqual({ moved: 1, to: addDays(lagosDay(), 1) });
    expect(await Task.countDocuments({ day: addDays(lagosDay(), 1) })).toBe(1);
  });
});

describe("streak and Growth Score", () => {
  async function seed(userId: unknown, days: Record<number, [number, number]>) {
    const goal = await Goal.create({ userId, title: "Goal" });
    const docs = Object.entries(days).flatMap(([offset, [done, total]]) =>
      Array.from({ length: total }, (_, i) => ({
        userId,
        goalId: goal._id,
        day: addDays(lagosDay(), Number(offset)),
        title: `Task ${i}`,
        done: i < done,
      }))
    );
    await Task.create(docs);
  }

  it("counts consecutive finished days, skipping rest days, and marks missed ones", async () => {
    const { user } = await member();
    // -1, -2 done; -3 rest; -4 done; -5 missed.
    await seed(user._id, { [-1]: [2, 2], [-2]: [1, 1], [-4]: [3, 3], [-5]: [1, 2], 0: [0, 2] });
    const progress = await getProgress(user._id);
    expect(progress.streakDays).toBe(3);
    const statusOf = (offset: number) => progress.month.days.find((d) => d.day === addDays(lagosDay(), offset))?.status;
    expect(statusOf(0)).toBe("today");
    if (addDays(lagosDay(), -5).slice(0, 7) === lagosMonth()) expect(statusOf(-5)).toBe("missed");
    // Completion 7/8 (today's open tasks don't count yet) over 4 days of tasks (of 7 to settle), streak 3/14.
    expect(progress.score).toBe(Math.round(100 * (0.7 * (7 / 8) * (4 / 7) + 0.3 * (3 / 14))));
  });

  it("builds up over the first week instead of jumping to 72 on day one", async () => {
    const { user } = await member();
    await seed(user._id, { [-1]: [2, 2] });
    // One finished day: 1/7 of the completion part plus 1/14 of the streak part.
    expect((await getProgress(user._id)).score).toBe(Math.round(100 * (0.7 * (1 / 7) + 0.3 * (1 / 14))));
  });

  it("includes today once it is finished, and reports the weekly change", async () => {
    const { user, token } = await member();
    await seed(user._id, { 0: [1, 1], [-1]: [1, 1] });
    const progress = await data(await getProgressRoute(authed("/api/app/v1/progress", "GET", token)));
    expect(progress.streakDays).toBe(2);
    expect(progress.weeklyChange).toBe(progress.score);
  });

  it("is zero for someone who hasn't started", async () => {
    const { user } = await member();
    expect(await getProgress(user._id)).toMatchObject({ streakDays: 0, score: 0, weeklyChange: 0 });
  });
});

describe("proof", () => {
  it("accepts proof for a finished day with files from the member's own folder", async () => {
    const { user, token } = await member();
    const goal = await Goal.create({ userId: user._id, title: "Goal" });
    const task = await Task.create({ userId: user._id, goalId: goal._id, day: lagosDay(), title: "Do it" });
    const file = { publicId: `ourtalento/proof/${user._id}/shot1`, name: "shot.png", kind: "image", size: 2000 };

    expect((await submitProof(authed("/x", "POST", token, { files: [file] }))).status).toBe(409);
    await Task.updateOne({ _id: task._id }, { done: true });

    const foreign = { ...file, publicId: "ourtalento/proof/someone-else/shot" };
    expect((await submitProof(authed("/x", "POST", token, { files: [foreign] }))).status).toBe(400);

    const res = await submitProof(authed("/x", "POST", token, { files: [file], note: "Sent 3 applications" }));
    expect(res.status).toBe(201);
    expect((await data(res)).proof).toMatchObject({ status: "in_review", note: "Sent 3 applications", files: [{ name: "shot.png", url: "https://files.example/signed" }] });

    // Sending again replaces the files and deletes the dropped ones.
    const second = { ...file, publicId: `ourtalento/proof/${user._id}/shot2` };
    expect((await submitProof(authed("/x", "POST", token, { files: [second] }))).status).toBe(200);
    expect(deleteProofFiles).toHaveBeenCalledWith([expect.objectContaining({ publicId: file.publicId })]);
  });

  it("deletes files 24 hours after review and keeps the record", async () => {
    const { user } = await member();
    const files = [{ publicId: `ourtalento/proof/${user._id}/a`, name: "a" }];
    const old = await ProofSubmission.create({ userId: user._id, day: addDays(lagosDay(), -3), files, status: "approved", reviewedAt: new Date(Date.now() - 25 * 60 * 60 * 1000) });
    const fresh = await ProofSubmission.create({ userId: user._id, day: addDays(lagosDay(), -1), files, status: "approved", reviewedAt: new Date(Date.now() - 60 * 60 * 1000) });
    const waiting = await ProofSubmission.create({ userId: user._id, day: lagosDay(), files, status: "in_review" });

    expect(await deleteReviewedProofFiles()).toEqual({ deleted: 1 });
    expect(await ProofSubmission.findById(old._id)).toMatchObject({ files: [], status: "approved" });
    expect((await ProofSubmission.findById(old._id))?.filesDeletedAt).toBeInstanceOf(Date);
    expect((await ProofSubmission.findById(fresh._id))?.files).toHaveLength(1);
    expect((await ProofSubmission.findById(waiting._id))?.files).toHaveLength(1);
  });
});

describe("mentors and calls", () => {
  /** An open time `days` ahead at `hhmm` Lagos time. */
  const at = (days: number, hhmm = "10:00") => new Date(lagosTime(addDays(lagosDay(), days), hhmm)).toISOString();
  const inThreeDays = () => at(3);

  it("lists published mentors and their open times, day by day", async () => {
    const { token } = await member();
    const coach = await mentor();
    const { mentors } = await data(await listMentors(authed("/api/app/v1/mentors", "GET", token)));
    expect(mentors).toEqual([expect.objectContaining({ id: String(coach._id), name: "Precious Evans", callTypes: [expect.objectContaining({ minutes: 30, credits: 1 }), expect.objectContaining({ minutes: 60, credits: 2 })] })]);

    const from = addDays(lagosDay(), 2);
    const slots = await data(await getSlots(authed(`/x?minutes=30&from=${from}&to=${addDays(from, 1)}`, "GET", token), params(String(coach._id))));
    expect(slots.days).toHaveLength(2);
    // 08:00 to 20:00 in 30-minute steps: 24 starts a day.
    expect(slots.days[0].slots).toHaveLength(24);
    expect(slots.days[0].slots[0]).toBe(at(2, "08:00"));
    expect(slots.slots).toHaveLength(48);
    expect((await getSlots(authed(`/x?minutes=45`, "GET", token), params(String(coach._id)))).status).toBe(404);
  });

  it("books a call with a credit, refunds it when cancelled early, and blocks a third", async () => {
    const { user, token } = await member();
    const coach = await mentor();

    const first = await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start: inThreeDays(), notes: "My CV" }));
    expect(first.status).toBe(201);
    const booked = await data(first);
    expect(booked.booking).toMatchObject({ credits: 1, meetingUrl: "https://meet.google.com/abc", status: "booked" });
    expect(booked.credits).toMatchObject({ allowance: 2, used: 1, available: 1 });
    expect(notifyBooking).toHaveBeenCalledWith(expect.objectContaining({ notes: "My CV" }), "booked");

    // 60 minutes costs 2: not enough left.
    expect((await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 60, start: at(4) }))).status).toBe(402);

    const cancelled = await data(await cancelBooking(authed("/x", "POST", token), params(booked.booking.id)));
    expect(cancelled.booking).toMatchObject({ status: "cancelled", creditsRefunded: true });
    expect(cancelled.credits.available).toBe(2);
    expect(notifyBooking).toHaveBeenLastCalledWith(expect.anything(), "cancelled", expect.anything());

    const listed = await data(await listBookings(authed("/x", "GET", token)));
    expect(listed.bookings).toHaveLength(1);
    expect(await MentorBooking.countDocuments({ userId: user._id })).toBe(1);
  });

  it("keeps the credit when a call is cancelled within 24 hours", async () => {
    const { user, token } = await member();
    const coach = await mentor();
    const booking = await MentorBooking.create({ userId: user._id, mentorId: coach._id, minutes: 30, credits: 1, creditMonth: lagosMonth(), startsAt: new Date(Date.now() + 5 * 60 * 60 * 1000), endsAt: new Date(Date.now() + 6 * 60 * 60 * 1000) });
    const result = await data(await cancelBooking(authed("/x", "POST", token), params(String(booking._id))));
    expect(result.booking.creditsRefunded).toBe(false);
    expect(result.credits.available).toBe(1);
  });

  it("gives non-members no credits but lets the team grant extra", async () => {
    const { user, token } = await member({ paid: false });
    const coach = await mentor();
    expect((await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start: inThreeDays() }))).status).toBe(402);
    await CallCreditGrant.create({ userId: user._id, month: lagosMonth(), amount: 1, reason: "Scholarship", grantedBy: coach._id });
    expect((await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start: inThreeDays() }))).status).toBe(201);
  });

  it("makes the kickoff call free, once", async () => {
    const { token } = await member();
    const coach = await mentor();
    // The free call is 30 minutes, not 60.
    const long = await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 60, start: at(3), kickoff: true }));
    expect(long.status).toBe(400);
    const kickoff = await data(await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start: at(3), kickoff: true })));
    expect(kickoff.booking).toMatchObject({ kickoff: true, credits: 0 });
    expect(kickoff.credits.available).toBe(2);
    const again = await data(await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start: at(4), kickoff: true })));
    expect(again.booking).toMatchObject({ kickoff: false, credits: 1 });
  });

  it("refuses a taken time, a time outside the host's hours and one too soon, with no credit used", async () => {
    const a = await member();
    const b = await member();
    const coach = await mentor();
    const book = (token: string, start: string) => createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start }));

    expect((await book(a.token, at(3, "10:00"))).status).toBe(201);
    // Same time, and inside the 15-minute gap after it.
    expect((await book(b.token, at(3, "10:00"))).status).toBe(409);
    expect((await book(b.token, at(3, "10:30"))).status).toBe(409);
    expect((await book(b.token, at(3, "10:45"))).status).toBe(409);
    // Off the half hour, after hours, and inside the 12-hour notice.
    expect((await book(b.token, at(3, "11:10"))).status).toBe(409);
    expect((await book(b.token, at(3, "20:00"))).status).toBe(409);
    expect((await book(b.token, new Date(Date.now() + 60 * 60 * 1000).toISOString())).status).toBe(409);
    expect(await MentorBooking.countDocuments({ userId: b.user._id })).toBe(0);
    expect((await book(b.token, at(3, "11:00"))).status).toBe(201);
  });

  it("lets only one of two people tapping the same time at once get it", async () => {
    const a = await member();
    const b = await member();
    const coach = await mentor();
    await MentorBooking.syncIndexes();
    const start = at(5, "14:00");
    const results = await Promise.all(
      [a, b].map((m) => createBooking(authed("/x", "POST", m.token, { mentorId: String(coach._id), minutes: 30, start })))
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await MentorBooking.countDocuments({ mentorId: coach._id, status: "booked" })).toBe(1);
  });

  it("moves a call to another open time and refuses a taken one", async () => {
    const a = await member();
    const b = await member();
    const coach = await mentor();
    const mine = await data(await createBooking(authed("/x", "POST", a.token, { mentorId: String(coach._id), minutes: 30, start: at(3, "09:00") })));
    await createBooking(authed("/x", "POST", b.token, { mentorId: String(coach._id), minutes: 30, start: at(3, "12:00") }));

    expect((await rescheduleBooking(authed("/x", "POST", a.token, { start: at(3, "12:00") }), params(mine.booking.id))).status).toBe(409);
    const moved = await rescheduleBooking(authed("/x", "POST", a.token, { start: at(4, "16:00") }), params(mine.booking.id));
    expect(moved.status).toBe(200);
    expect((await data(moved)).booking.startsAt).toBe(at(4, "16:00"));
    expect(notifyBooking).toHaveBeenLastCalledWith(expect.anything(), "moved");
    // Its old time is free again.
    expect((await createBooking(authed("/x", "POST", b.token, { mentorId: String(coach._id), minutes: 30, start: at(3, "09:00") }))).status).toBe(201);
  });

  it("refuses to move a call less than 24 hours away, and lists the host with each call", async () => {
    const a = await member();
    const coach = await mentor();
    const mine = await data(await createBooking(authed("/x", "POST", a.token, { mentorId: String(coach._id), minutes: 30, start: at(3, "09:00") })));
    // Pretend the call is in 20 hours.
    await MentorBooking.updateOne({ _id: mine.booking.id }, { $set: { startsAt: new Date(Date.now() + 20 * 60 * 60 * 1000) } });
    const refused = await rescheduleBooking(authed("/x", "POST", a.token, { start: at(4, "16:00") }), params(mine.booking.id));
    expect(refused.status).toBe(400);
    expect((await refused.json()).message).toMatch(/24 hours/);

    const listed = await data(await listBookings(authed("/x", "GET", a.token)));
    expect(listed.bookings[0].host).toMatchObject({ id: String(coach._id), name: expect.any(String) });
  });

  it("keeps days off and the host's own hours", async () => {
    const { token } = await member();
    const coach = await mentor();
    const off = addDays(lagosDay(), 3);
    await MentorProfile.updateOne({ userId: coach._id }, { $set: { timeOff: [{ from: off, to: off }] } });
    const slots = await data(await getSlots(authed(`/x?minutes=30&from=${off}&to=${addDays(off, 1)}`, "GET", token), params(String(coach._id))));
    expect(slots.days[0].slots).toEqual([]);
    expect(slots.days[1].slots.length).toBeGreaterThan(0);
    expect((await createBooking(authed("/x", "POST", token, { mentorId: String(coach._id), minutes: 30, start: at(3) }))).status).toBe(409);
  });

  it("rates a finished call and shows the review on the mentor's profile", async () => {
    const { user, token } = await member();
    const coach = await mentor();
    const past = new Date(Date.now() - DAY);
    const booking = await MentorBooking.create({ userId: user._id, mentorId: coach._id, minutes: 30, credits: 1, creditMonth: lagosMonth(), startsAt: past, endsAt: past });
    expect((await rateBooking(authed("/x", "POST", token, { rating: 6 }), params(String(booking._id)))).status).toBe(400);
    expect((await rateBooking(authed("/x", "POST", token, { rating: 5, review: "Very helpful" }), params(String(booking._id)))).status).toBe(200);
    const profile = await data(await getMentor(authed("/x", "GET", token), params(String(coach._id))));
    expect(profile.mentor).toMatchObject({ rating: 5, reviewCount: 1 });
    expect(profile.reviews[0]).toMatchObject({ quote: "Very helpful", author: `${user.firstName} ${user.lastName.slice(0, 1)}.` });
  });
});

describe("Sunday check-ins", () => {
  it("saves one check-in per week and updates it when sent again", async () => {
    const { token } = await member();
    expect((await checkIn(authed("/x", "POST", token, { mood: "awful", energy: "low" }))).status).toBe(400);
    await checkIn(authed("/x", "POST", token, { mood: "good", energy: "steady", wins: "Two interviews" }));
    await checkIn(authed("/x", "POST", token, { mood: "great", energy: "high", focus: ["5 applications"] }));
    const result = await data(await listCheckIns(authed("/x", "GET", token)));
    expect(result.thisWeekDone).toBe(true);
    expect(result.checkIns).toHaveLength(1);
    expect(result.checkIns[0]).toMatchObject({ mood: "great", energy: "high", focus: ["5 applications"] });
  });
});

describe("goal limit", () => {
  it("lets a member work on 3 goals at once, counting reopened ones", async () => {
    const { token } = await member();
    const ids: string[] = [];
    for (const title of ["One", "Two", "Three"]) {
      const res = await createGoal(authed("/api/app/v1/goals", "POST", token, { title }));
      expect(res.status).toBe(201);
      ids.push((await data(res)).goal.id);
    }
    const fourth = await createGoal(authed("/api/app/v1/goals", "POST", token, { title: "Four" }));
    expect(fourth.status).toBe(409);
    expect((await fourth.json()).message).toMatch(/up to 3 goals/);

    // Finishing one makes room; reopening it when full is refused.
    expect((await patchGoal(authed(`/api/app/v1/goals/${ids[0]}`, "PATCH", token, { status: "completed" }), params(ids[0]))).status).toBe(200);
    expect((await createGoal(authed("/api/app/v1/goals", "POST", token, { title: "Four" }))).status).toBe(201);
    const reopen = await patchGoal(authed(`/api/app/v1/goals/${ids[0]}`, "PATCH", token, { status: "active" }), params(ids[0]));
    expect(reopen.status).toBe(409);
    // Renaming an active goal still works when full.
    expect((await patchGoal(authed(`/api/app/v1/goals/${ids[1]}`, "PATCH", token, { title: "Two, renamed" }), params(ids[1]))).status).toBe(200);
  });
});
