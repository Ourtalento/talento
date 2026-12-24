import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { sendPushToUser } from "../../src/lib/app-push";
import {
  addTasksFor,
  canManageMember,
  createGoalFor,
  importTasksCsv,
  parseCsv,
  reviewProof,
} from "../../src/lib/showing-up-admin";
import { visibleTaskFilter } from "../../src/lib/showing-up";
import { Goal } from "../../src/models/Goal";
import { Membership } from "../../src/models/Membership";
import { MentorBooking } from "../../src/models/MentorBooking";
import { ProofSubmission } from "../../src/models/ProofSubmission";
import { Task } from "../../src/models/Task";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));

const push = jest.mocked(sendPushToUser);

async function coach(overrides: Record<string, unknown> = {}) {
  return User.create({
    firstName: "Tolu",
    lastName: "Coach",
    email: `coach${Math.random()}@example.com`,
    passwordHash: "hashed",
    phone: "08000000000",
    role: "coach",
    emailVerified: true,
    ...overrides,
  });
}

beforeEach(async () => {
  await resetDatabase();
  push.mockClear();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("team access", () => {
  it("lets the lead coach manage anyone, and other coaches only their mentees", async () => {
    const lead = await coach({ isLeadCoach: true });
    const mentor = await coach();
    const mentee = await createStudent();
    const stranger = await createStudent();
    await MentorBooking.create({ userId: mentee._id, mentorId: mentor._id, minutes: 30, creditMonth: "2026-12", startsAt: new Date(), endsAt: new Date() });

    expect(await canManageMember(lead, String(stranger._id))).toBe(true);
    expect(await canManageMember(mentor, String(mentee._id))).toBe(true);
    expect(await canManageMember(mentor, String(stranger._id))).toBe(false);
    await expect(createGoalFor(mentor, String(stranger._id), { title: "x" })).rejects.toMatchObject({ status: 404 });
  });

  it("marks tasks from a mentor as the mentor's and pushes the member", async () => {
    const mentor = await coach();
    const mentee = await createStudent();
    await MentorBooking.create({ userId: mentee._id, mentorId: mentor._id, minutes: 30, creditMonth: "2026-12", startsAt: new Date(), endsAt: new Date() });
    const goal = await createGoalFor(mentor, String(mentee._id), { title: "Ship a portfolio" });
    expect(goal.createdBy.kind).toBe("mentor");

    await addTasksFor(mentor, String(mentee._id), String(goal._id), addDays(lagosDay(), 1), [{ title: "Pick 3 projects", minutes: 40 }, { title: "Write case study" }]);
    const tasks = await Task.find({ userId: mentee._id }).sort({ position: 1 });
    expect(tasks.map((t) => [t.title, t.position, t.createdBy.kind])).toEqual([
      ["Pick 3 projects", 0, "mentor"],
      ["Write case study", 1, "mentor"],
    ]);
    expect(push).toHaveBeenLastCalledWith(String(mentee._id), expect.objectContaining({ title: "2 new tasks added", body: "Tolu added 2 tasks for tomorrow." }));
  });
});

describe("lapsed Growth Circle members", () => {
  const DAY = 24 * 60 * 60 * 1000;

  it("keeps team tasks for 10 days after membership ends, then hides them and stops new ones", async () => {
    const lead = await coach({ isLeadCoach: true });
    const member = await createStudent({ firstName: "Kemi" });
    const membership = await Membership.create({ userId: member._id, accessEndsAt: new Date(Date.now() - 9 * DAY) });
    const goal = await createGoalFor(lead, String(member._id), { title: "Grow on LinkedIn" });
    await addTasksFor(lead, String(member._id), String(goal._id), lagosDay(), [{ title: "Post once" }]);
    await Task.create({ userId: member._id, goalId: goal._id, day: lagosDay(), title: "My own task" });
    expect(await visibleTaskFilter(member)).toEqual({});

    membership.accessEndsAt = new Date(Date.now() - 11 * DAY);
    await membership.save();
    const visible = await Task.find({ userId: member._id, ...(await visibleTaskFilter(member)) });
    expect(visible.map((t) => t.title)).toEqual(["My own task"]);
    await expect(addTasksFor(lead, String(member._id), String(goal._id), lagosDay(), [{ title: "More" }])).rejects.toMatchObject({ status: 409 });

    // The spreadsheet import skips them and carries on with everyone else.
    const other = await createStudent({ email: "other@example.com" });
    const result = await importTasksCsv(lead, `email,goal,day,title\n${member.email},Grow on LinkedIn,${lagosDay()},Again\nother@example.com,Ship,${lagosDay()},Go`);
    expect(result.added).toBe(1);
    expect(result.errors[0].message).toMatch(/Kemi’s Growth Circle membership ended/);
    expect(await Task.countDocuments({ userId: other._id })).toBe(1);

    // Never paid: the team can still set tasks.
    const free = await createStudent();
    const freeGoal = await createGoalFor(lead, String(free._id), { title: "Start" });
    await expect(addTasksFor(lead, String(free._id), String(freeGoal._id), lagosDay(), [{ title: "Go" }])).resolves.toHaveLength(1);
  });
});

describe("proof review", () => {
  it("approves or asks for more with feedback, and pushes the result", async () => {
    const lead = await coach({ role: "admin" });
    const member = await createStudent();
    const proof = await ProofSubmission.create({ userId: member._id, day: lagosDay(), files: [{ publicId: "p/1" }] });

    await expect(reviewProof(lead, String(proof._id), "request_changes", "")).rejects.toMatchObject({ status: 400 });
    await reviewProof(lead, String(proof._id), "request_changes", "Show the sent applications");
    expect(await ProofSubmission.findById(proof._id)).toMatchObject({ status: "changes_requested", feedback: "Show the sent applications" });
    expect(push).toHaveBeenLastCalledWith(String(member._id), expect.objectContaining({ title: "Your coach needs a bit more" }));
    await expect(reviewProof(lead, String(proof._id), "approve", "")).rejects.toMatchObject({ status: 409 });
  });
});

describe("spreadsheet import", () => {
  it("reads quoted CSV cells", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
    ]);
  });

  it("adds good rows, creates missing goals, reports bad rows and pushes each member once", async () => {
    const lead = await coach({ isLeadCoach: true });
    const ada = await createStudent({ email: "ada@example.com" });
    const tomorrow = addDays(lagosDay(), 1);
    const [y, m, d] = tomorrow.split("-");
    const csv = [
      "email,goal,day,title,minutes,tip",
      `ada@example.com,Land a remote job,${tomorrow},Apply to 3 roles,45,Tailor the first line`,
      `ADA@example.com,land a remote job,${d}/${m}/${y},Message 2 recruiters,,`,
      `nobody@example.com,Goal,${tomorrow},Task,30,`,
      `ada@example.com,Land a remote job,2020-01-01,Too late,30,`,
    ].join("\n");

    const result = await importTasksCsv(lead, csv);
    expect(result).toMatchObject({ added: 2, members: 1 });
    expect(result.errors.map((e) => e.row)).toEqual([4, 5]);
    expect(await Goal.countDocuments({ userId: ada._id })).toBe(1);
    expect(await Task.find({ userId: ada._id, day: tomorrow }).sort({ position: 1 }).then((t) => t.map((x) => [x.title, x.minutes, x.createdBy.kind]))).toEqual([
      ["Apply to 3 roles", 45, "team"],
      ["Message 2 recruiters", 30, "team"],
    ]);
    expect(push).toHaveBeenCalledTimes(1);
  });

  it("needs the required columns", async () => {
    const lead = await coach({ isLeadCoach: true });
    await expect(importTasksCsv(lead, "email,title\na@b.com,x")).rejects.toThrow("“goal”");
  });
});

describe("task times and details", () => {
  it("keeps a start and end time and the full brief, and refuses an end before the start", async () => {
    const lead = await coach({ isLeadCoach: true });
    const member = await createStudent();
    await Membership.create({ userId: member._id, accessEndsAt: new Date(Date.now() + 30 * 86_400_000), paidMonths: 1 });
    const goal = await createGoalFor(lead, String(member._id), { title: "Grow on LinkedIn" });
    const day = addDays(lagosDay(), 1);

    await addTasksFor(lead, String(member._id), String(goal._id), day, [
      { title: "Draft 2 posts", startTime: "10:00", dueTime: "12:00", details: "Use the hook formula from Monday’s call." },
    ]);
    const task = await Task.findOne({ userId: member._id });
    expect(task).toMatchObject({ startTime: "10:00", dueTime: "12:00", details: "Use the hook formula from Monday’s call." });
    expect(push).toHaveBeenCalledWith(String(member._id), expect.objectContaining({ title: "New task added" }));

    await expect(
      addTasksFor(lead, String(member._id), String(goal._id), day, [{ title: "Backwards", startTime: "15:00", dueTime: "09:00" }])
    ).rejects.toMatchObject({ message: expect.stringMatching(/end time must be after/) });
  });

  it("reads start, end and details columns from a CSV", async () => {
    const lead = await coach({ isLeadCoach: true });
    const member = await createStudent({ email: "csvtimes@example.com" });
    await Membership.create({ userId: member._id, accessEndsAt: new Date(Date.now() + 30 * 86_400_000), paidMonths: 1 });
    const day = addDays(lagosDay(), 2);
    const result = await importTasksCsv(lead, `email,goal,day,title,start,end,details\ncsvtimes@example.com,Get hired,${day},Apply to 3 roles,9:00,10:30,Use the job list`);
    expect(result).toMatchObject({ added: 1, errors: [] });
    expect(await Task.findOne({ userId: member._id })).toMatchObject({ startTime: "09:00", dueTime: "10:30", details: "Use the job list" });
  });
});

describe("goal limit for the team", () => {
  it("won't give a member a 4th goal", async () => {
    const lead = await coach({ isLeadCoach: true });
    const member = await createStudent({ firstName: "Tobi" });
    for (const title of ["One", "Two", "Three"]) await createGoalFor(lead, String(member._id), { title });
    await expect(createGoalFor(lead, String(member._id), { title: "Four" })).rejects.toMatchObject({ status: 409 });
    expect(await Goal.countDocuments({ userId: member._id, status: "active" })).toBe(3);
  });
});
