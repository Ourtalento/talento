import { POST as coachLogin } from "../../src/app/api/coach/auth/login/route";
import { POST as replyToCheckIn } from "../../src/app/api/coach/check-ins/[id]/reply/route";
import { DELETE as deleteDeliverable } from "../../src/app/api/coach/deliverables/[id]/route";
import { POST as addDeliverable } from "../../src/app/api/coach/engagements/[id]/deliverables/route";
import { PATCH as patchEngagement } from "../../src/app/api/coach/engagements/[id]/route";
import { PATCH as patchSession } from "../../src/app/api/coach/engagements/[id]/sessions/[sessionId]/route";
import { POST as addCoach } from "../../src/app/api/coach/team/route";
import { POST as submitCheckIn } from "../../src/app/api/student/engagements/[id]/check-ins/route";
import { POST as submitIntake } from "../../src/app/api/student/engagements/[id]/intake/route";
import { dueInstalmentReminder, runConsultingReminders } from "../../src/lib/consulting-emails";
import {
  sendAuditCompletedEmail,
  sendAuditCreditExpiringEmail,
  sendCheckInReplyEmail,
  sendDeliverableAddedEmail,
  sendInstalmentReminderEmail,
} from "../../src/lib/mailer";
import { hashPassword } from "../../src/lib/password";
import { getCurrentUserDocument, requireAuthenticatedUser } from "../../src/lib/server-auth";
import { CheckIn } from "../../src/models/CheckIn";
import { Deliverable } from "../../src/models/Deliverable";
import { Engagement } from "../../src/models/Engagement";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
  getSession: jest.fn().mockResolvedValue(null),
}));

jest.mock("../../src/lib/server-auth", () => ({
  getCurrentUserDocument: jest.fn(),
  requireAuthenticatedUser: jest.fn(),
}));

jest.mock("../../src/lib/mailer", () => ({
  sendAuditCompletedEmail: jest.fn().mockResolvedValue(undefined),
  sendAuditCreditExpiringEmail: jest.fn().mockResolvedValue(undefined),
  sendCheckInReplyEmail: jest.fn().mockResolvedValue(undefined),
  sendDeliverableAddedEmail: jest.fn().mockResolvedValue(undefined),
  sendInstalmentReminderEmail: jest.fn().mockResolvedValue(undefined),
}));

const DAY = 24 * 60 * 60 * 1000;
const currentUser = jest.mocked(getCurrentUserDocument);
const authUser = jest.mocked(requireAuthenticatedUser);

let coachCount = 0;
async function makeCoach(extra: Record<string, unknown> = {}) {
  coachCount += 1;
  return User.create({
    role: "coach",
    firstName: `Coach${coachCount}`,
    lastName: "Test",
    email: `coach${coachCount}@example.com`,
    passwordHash: await hashPassword("coach-password-123"),
    emailVerified: true,
    coachActive: true,
    ...extra,
  });
}

function signInAs(user: unknown) {
  currentUser.mockResolvedValue(user as never);
  authUser.mockResolvedValue(user as never);
}

async function paidEngagement(userId: string, extra: Record<string, unknown> = {}) {
  return Engagement.create({
    userId,
    offer: "brand_build",
    plan: "full",
    status: "booked",
    totalPrice: 450000,
    amountPaid: 450000,
    instalmentsPaid: 1,
    paidAt: new Date(),
    ...extra,
  });
}

const params = <T extends Record<string, string>>(value: T) => ({ params: Promise.resolve(value) });

function formRequest(url: string, fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new Request(`http://localhost${url}`, { method: "POST", body: form });
}

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
});

afterAll(disconnectDatabase);

describe("coach access", () => {
  it("lets a coach manage only the clients assigned to them", async () => {
    const client = await createStudent();
    const mine = await makeCoach();
    const other = await makeCoach();
    const engagement = await paidEngagement(client.id, { coachId: other._id });

    signInAs(mine);
    const denied = await patchEngagement(jsonRequest("/x", "PATCH", { action: "start" }), params({ id: engagement.id }));
    expect(denied.status).toBe(404);

    signInAs(await makeCoach({ isLeadCoach: true }));
    const allowed = await patchEngagement(jsonRequest("/x", "PATCH", { action: "start" }), params({ id: engagement.id }));
    expect(allowed.status).toBe(200);
    expect((await Engagement.findById(engagement.id))!).toMatchObject({ status: "in_progress", currentWeek: 1 });
  });

  it("refuses clients and deactivated coaches", async () => {
    const client = await createStudent();
    const engagement = await paidEngagement(client.id);

    signInAs(client);
    expect((await patchEngagement(jsonRequest("/x", "PATCH", { action: "start" }), params({ id: engagement.id }))).status).toBe(403);

    signInAs(await makeCoach({ coachActive: false, isLeadCoach: true }));
    expect((await patchEngagement(jsonRequest("/x", "PATCH", { action: "start" }), params({ id: engagement.id }))).status).toBe(403);
  });

  it("only signs coaches and admins in to the coach portal", async () => {
    const member = await makeCoach();
    await createStudent({ email: "client@example.com", passwordHash: await hashPassword("coach-password-123") });

    const coach = await coachLogin(jsonRequest("/x", "POST", { email: member.email, password: "coach-password-123" }));
    expect(coach.status).toBe(200);

    const student = await coachLogin(jsonRequest("/x", "POST", { email: "client@example.com", password: "coach-password-123" }));
    expect(student.status).toBe(401);
  });

  it("lets only the lead coach add coaches", async () => {
    signInAs(await makeCoach());
    const body = { firstName: "New", lastName: "Coach", email: "new@example.com", password: "temporary-pass-1" };
    expect((await addCoach(jsonRequest("/x", "POST", body))).status).toBe(403);

    signInAs(await makeCoach({ isLeadCoach: true }));
    expect((await addCoach(jsonRequest("/x", "POST", body))).status).toBe(201);
    expect(await User.findOne({ email: "new@example.com" })).toMatchObject({ role: "coach", isLeadCoach: false });
  });
});

describe("running a programme", () => {
  it("unlocks each month of Brand Build as its instalment is paid", async () => {
    const client = await createStudent();
    const engagement = await paidEngagement(client.id, {
      plan: "instalments",
      instalmentCount: 3,
      totalPrice: 450000,
      amountPaid: 150000,
    });
    signInAs(await makeCoach({ isLeadCoach: true }));
    const setWeek = (week: number) =>
      patchEngagement(jsonRequest("/x", "PATCH", { currentWeek: week }), params({ id: engagement.id }));

    expect((await setWeek(4)).status).toBe(200);
    expect((await setWeek(5)).status).toBe(409);

    await Engagement.updateOne({ _id: engagement._id }, { instalmentsPaid: 2 });
    expect((await setWeek(8)).status).toBe(200);
    expect((await setWeek(9)).status).toBe(409);

    await Engagement.updateOne({ _id: engagement._id }, { instalmentsPaid: 3 });
    expect((await setWeek(12)).status).toBe(200);
    expect((await setWeek(13)).status).toBe(400);
  });

  it("emails the audit-complete note once and starts the credit window", async () => {
    const client = await createStudent();
    const audit = await paidEngagement(client.id, { offer: "audit", totalPrice: 25000, amountPaid: 25000 });
    signInAs(await makeCoach({ isLeadCoach: true }));

    await patchEngagement(jsonRequest("/x", "PATCH", { action: "complete" }), params({ id: audit.id }));
    await patchEngagement(jsonRequest("/x", "PATCH", { action: "reopen" }), params({ id: audit.id }));
    await patchEngagement(jsonRequest("/x", "PATCH", { action: "complete" }), params({ id: audit.id }));

    const saved = (await Engagement.findById(audit.id))!;
    expect(saved.status).toBe("completed");
    expect(saved.completedAt).toBeTruthy();
    expect(jest.mocked(sendAuditCompletedEmail)).toHaveBeenCalledTimes(1);
  });

  it("starts the programme when the first session is marked done", async () => {
    const client = await createStudent();
    const engagement = await paidEngagement(client.id, {
      sessions: [{ calBookingUid: "s1", startsAt: new Date(Date.now() - DAY) }],
    });
    signInAs(await makeCoach({ isLeadCoach: true }));

    const sessionId = String(engagement.sessions[0]._id);
    await patchSession(jsonRequest("/x", "PATCH", { status: "completed" }), params({ id: engagement.id, sessionId }));

    expect((await Engagement.findById(engagement.id))!).toMatchObject({ status: "in_progress", currentWeek: 1 });
  });

  it("adds and removes Brand Vault deliverables", async () => {
    const client = await createStudent();
    const engagement = await paidEngagement(client.id);
    signInAs(await makeCoach({ isLeadCoach: true }));

    const missing = await addDeliverable(formRequest("/x", { title: "Empty", type: "positioning" }), params({ id: engagement.id }));
    expect(missing.status).toBe(400);

    const created = await addDeliverable(
      formRequest("/x", { title: "Your positioning", type: "positioning", body: "You help fintechs…", notify: "true" }),
      params({ id: engagement.id })
    );
    expect(created.status).toBe(201);
    expect(jest.mocked(sendDeliverableAddedEmail)).toHaveBeenCalledTimes(1);

    const quiet = await addDeliverable(
      formRequest("/x", { title: "Slides", type: "other", linkUrl: "https://docs.google.com/x" }),
      params({ id: engagement.id })
    );
    expect(quiet.status).toBe(201);
    expect(jest.mocked(sendDeliverableAddedEmail)).toHaveBeenCalledTimes(1);

    const deliverable = (await Deliverable.findOne({ title: "Slides" }))!;
    expect((await deleteDeliverable(new Request("http://localhost/x", { method: "DELETE" }), params({ id: deliverable.id }))).status).toBe(200);
    expect(await Deliverable.countDocuments()).toBe(1);
  });
});

describe("intake and check-ins", () => {
  it("saves the intake once the essentials are answered", async () => {
    const client = await createStudent();
    const engagement = await paidEngagement(client.id);
    signInAs(client);

    const partial = await submitIntake(jsonRequest("/x", "POST", { whatYouDo: "Design" }), params({ id: engagement.id }));
    expect(partial.status).toBe(400);

    const full = await submitIntake(
      jsonRequest("/x", "POST", { whatYouDo: "Design", audience: "Startups", goal: "Senior role" }),
      params({ id: engagement.id })
    );
    expect(full.status).toBe(200);
    expect((await Engagement.findById(engagement.id))!.intake!.submittedAt).toBeTruthy();
  });

  it("runs the weekly check-in loop: submit, edit, reply, then lock", async () => {
    const client = await createStudent();
    const engagement = await paidEngagement(client.id, { status: "in_progress", currentWeek: 2 });

    signInAs(client);
    const first = await submitCheckIn(jsonRequest("/x", "POST", { wins: "Posted", nextSteps: "Post again" }), params({ id: engagement.id }));
    expect(first.status).toBe(201);
    const edit = await submitCheckIn(jsonRequest("/x", "POST", { wins: "Posted twice", nextSteps: "Post again" }), params({ id: engagement.id }));
    expect(edit.status).toBe(200);
    const checkIn = (await CheckIn.findOne({ engagementId: engagement._id }))!;
    expect(checkIn).toMatchObject({ week: 2, wins: "Posted twice" });

    signInAs(await makeCoach({ isLeadCoach: true }));
    await replyToCheckIn(jsonRequest("/x", "POST", { reply: "Great work" }), params({ id: checkIn.id }));
    await replyToCheckIn(jsonRequest("/x", "POST", { reply: "Great work!" }), params({ id: checkIn.id }));
    expect(jest.mocked(sendCheckInReplyEmail)).toHaveBeenCalledTimes(1);

    signInAs(client);
    const locked = await submitCheckIn(jsonRequest("/x", "POST", { wins: "x", nextSteps: "y" }), params({ id: engagement.id }));
    expect(locked.status).toBe(409);
  });

  it("only opens check-ins once a Brand Build is under way", async () => {
    const client = await createStudent();
    const audit = await paidEngagement(client.id, { offer: "audit" });
    signInAs(client);
    const response = await submitCheckIn(jsonRequest("/x", "POST", { wins: "x", nextSteps: "y" }), params({ id: audit.id }));
    expect(response.status).toBe(404);
  });
});

describe("daily consulting reminders", () => {
  it("picks the most urgent instalment reminder and skips stale ones", () => {
    const now = new Date("2027-01-10T08:00:00Z");
    const due = (days: number) => new Date(now.getTime() + days * DAY);

    expect(dueInstalmentReminder(due(10), [], now)).toBeNull();
    expect(dueInstalmentReminder(due(2.5), [], now)).toMatchObject({ key: "instalment_3_days", overdue: false });
    expect(dueInstalmentReminder(due(-0.5), ["instalment_3_days"], now)).toMatchObject({ key: "instalment_due" });
    expect(dueInstalmentReminder(due(-5), [], now)).toMatchObject({ key: "instalment_overdue", overdue: true });
    expect(dueInstalmentReminder(due(-5), ["instalment_overdue"], now)).toBeNull();
    // Instalment 3 has its own keys, so instalment 2's reminders don't block it.
    expect(dueInstalmentReminder(due(2.5), ["instalment_3_days"], now, 3)).toMatchObject({ key: "instalment_3_3_days" });
  });

  it("sends each reminder once", async () => {
    const client = await createStudent();
    await paidEngagement(client.id, {
      plan: "instalments",
      totalPrice: 190000,
      amountPaid: 95000,
      nextInstalmentDueAt: new Date(Date.now() + 2 * DAY),
    });
    const lapsingAudit = await paidEngagement(client.id, {
      offer: "audit",
      status: "completed",
      completedAt: new Date(Date.now() - 12 * DAY),
    });
    const otherClient = await createStudent();
    await paidEngagement(otherClient.id, { offer: "audit", status: "completed", completedAt: new Date(Date.now() - 12 * DAY) });

    const first = await runConsultingReminders();
    const second = await runConsultingReminders();

    expect(first).toEqual({ instalmentReminders: 1, creditReminders: 1, circleReminders: 0 });
    expect(second).toEqual({ instalmentReminders: 0, creditReminders: 0, circleReminders: 0 });
    expect(jest.mocked(sendInstalmentReminderEmail)).toHaveBeenCalledTimes(1);
    // The first client already has a Brand Build, so only the other client is nudged.
    expect(jest.mocked(sendAuditCreditExpiringEmail)).toHaveBeenCalledTimes(1);
    expect((await Engagement.findById(lapsingAudit.id))!.emailsSent).not.toContain("credit_expiring");
  });
});
