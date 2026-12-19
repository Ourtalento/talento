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
import { Goal } from "../../src/models/Goal";
import { MentorBooking } from "../../src/models/MentorBooking";
import { ProofSubmission } from "../../src/models/ProofSubmission";
import { Task } from "../../src/models/Task";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/app-push", () => ({ sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }) }));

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
