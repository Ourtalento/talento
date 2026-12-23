import { POST as setupAccount } from "../../src/app/api/auth/setup-account/route";
import { POST as bookCall } from "../../src/app/api/app/v1/bookings/route";
import { GET as brandDoctorForm, POST as submitBrandDoctor } from "../../src/app/api/app/v1/brand-doctor/route";
import { GET as myLogbook } from "../../src/app/api/app/v1/me/logbook/route";
import { PATCH as appCallNotes } from "../../src/app/api/app/v1/staff/calls/[id]/route";
import { GET as appCommunity, PATCH as appEditCommunity } from "../../src/app/api/app/v1/staff/communities/[slug]/route";
import { POST as appRemoveMember } from "../../src/app/api/app/v1/staff/communities/[slug]/remove/route";
import { POST as appResolveReport } from "../../src/app/api/app/v1/staff/reports/[id]/route";
import { GET as staffHome } from "../../src/app/api/app/v1/staff/route";
import { POST as coachLogin } from "../../src/app/api/coach/auth/login/route";
import { PUT as saveQuestions } from "../../src/app/api/coach/brand-doctor/route";
import { DELETE as removeMessageRoute } from "../../src/app/api/coach/manage/messages/[id]/route";
import { GET as memberLogbook } from "../../src/app/api/coach/members/[id]/logbook/route";
import { PATCH as updateMember } from "../../src/app/api/coach/team/[id]/route";
import { POST as addMember } from "../../src/app/api/coach/team/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { createCalBooking } from "../../src/lib/cal-api";
import { communityConversation } from "../../src/lib/communities";
import { createAccountSetupUrl } from "../../src/lib/guest-checkout";
import { collectLogbook, pdfSafe, renderLogbookPdf } from "../../src/lib/logbook";
import { sendBrandDoctorMemberEmail, sendBrandDoctorTeamEmail, sendStaffInviteEmail } from "../../src/lib/mailer";
import { hashPassword } from "../../src/lib/password";
import { getCurrentUserDocument } from "../../src/lib/server-auth";
import { BrandDoctorSubmission } from "../../src/models/BrandDoctor";
import { Community } from "../../src/models/Community";
import { Goal } from "../../src/models/Goal";
import { Membership } from "../../src/models/Membership";
import { MentorBooking } from "../../src/models/MentorBooking";
import { MentorProfile } from "../../src/models/MentorProfile";
import { Message } from "../../src/models/Message";
import { Report } from "../../src/models/Report";
import { Task } from "../../src/models/Task";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/server-auth", () => ({
  getCurrentUserDocument: jest.fn(),
  requireAuthenticatedUser: jest.fn(),
}));
jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));
jest.mock("../../src/lib/mailer", () => ({
  sendStaffInviteEmail: jest.fn().mockResolvedValue(undefined),
  sendBrandDoctorTeamEmail: jest.fn().mockResolvedValue(undefined),
  sendBrandDoctorMemberEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/cal-api", () => ({
  ...jest.requireActual("../../src/lib/cal-api"),
  createCalBooking: jest.fn(),
}));

const currentUser = jest.mocked(getCurrentUserDocument);
const invite = jest.mocked(sendStaffInviteEmail);
const teamEmail = jest.mocked(sendBrandDoctorTeamEmail);
const memberEmail = jest.mocked(sendBrandDoctorMemberEmail);
const cal = jest.mocked(createCalBooking);
const DAY = 86_400_000;
jest.setTimeout(30_000);
const PASSWORD = "Staff-password-123";

const json = async (response: Response) => (await response.json()).data;
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const bySlug = (slug: string) => ({ params: Promise.resolve({ slug }) });
function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

let count = 0;
async function staff(role: "coach" | "mentor" | "manager" | "admin", extra: Record<string, unknown> = {}) {
  count += 1;
  return User.create({
    role,
    firstName: `${role}${count}`,
    lastName: "Team",
    email: `${role}${count}@example.com`,
    passwordHash: await hashPassword(PASSWORD),
    emailVerified: true,
    coachActive: true,
    ...extra,
  });
}
const tokenFor = async (user: { toObject(): never }) => (await issueAppTokens(user.toObject())).accessToken;
const signInAs = (user: unknown) => currentUser.mockResolvedValue(user as never);

async function community(slug: string, moderatorIds: unknown[] = []) {
  const c = await Community.create({ slug, name: slug[0].toUpperCase() + slug.slice(1), initials: slug.slice(0, 2).toUpperCase(), moderatorIds });
  const conversation = await communityConversation(c);
  return { community: c, conversationId: conversation._id };
}

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
});
afterAll(disconnectDatabase);

describe("adding the team", () => {
  it("lets only admins and the lead coach add mentors and community managers, and emails an invite", async () => {
    await community("growth");
    const body = { role: "manager", firstName: "Mo", lastName: "Manager", email: "mo@example.com", communities: ["growth"] };

    signInAs(await staff("coach"));
    expect((await addMember(jsonRequest("/x", "POST", body))).status).toBe(403);
    signInAs(await staff("manager"));
    expect((await addMember(jsonRequest("/x", "POST", body))).status).toBe(403);

    signInAs(await staff("coach", { isLeadCoach: true }));
    expect((await addMember(jsonRequest("/x", "POST", { ...body, communities: [] }))).status).toBe(400);
    expect((await addMember(jsonRequest("/x", "POST", { ...body, communities: ["nowhere"] }))).status).toBe(400);
    expect(await User.exists({ email: "mo@example.com" })).toBeNull();

    expect((await addMember(jsonRequest("/x", "POST", body))).status).toBe(201);
    const mo = await User.findOne({ email: "mo@example.com" });
    expect(mo).toMatchObject({ role: "manager", needsPasswordSetup: true, coachActive: true });
    expect((await Community.findOne({ slug: "growth" }))!.moderatorIds.map(String)).toEqual([String(mo!._id)]);
    expect(invite).toHaveBeenCalledWith(expect.objectContaining({ email: "mo@example.com", roleLabel: "Community manager" }));

    // A mentor gets an unlisted profile; nobody can be made an admin from here.
    expect((await addMember(jsonRequest("/x", "POST", { ...body, role: "mentor", email: "me@example.com" }))).status).toBe(201);
    const mentor = await User.findOne({ email: "me@example.com" });
    expect(await MentorProfile.findOne({ userId: mentor!._id })).toMatchObject({ published: false });
    expect((await addMember(jsonRequest("/x", "POST", { ...body, role: "admin", email: "ad@example.com" }))).status).toBe(400);
  });

  it("lets an invited manager choose a password and sends them to their communities", async () => {
    const mo = await staff("manager", { needsPasswordSetup: true });
    const url = await createAccountSetupUrl(mo._id);
    const token = new URL(url).searchParams.get("token");
    const response = await setupAccount(jsonRequest("/x", "POST", { token, password: "a-new-password" }));
    expect(response.status).toBe(200);
    expect((await json(response)).redirectTo).toBe("/coach/my-communities");
    expect(await User.findById(mo._id)).toMatchObject({ needsPasswordSetup: false });
  });

  it("signs mentors and managers in to the portal until they're deactivated", async () => {
    const mentor = await staff("mentor");
    const ok = await coachLogin(jsonRequest("/x", "POST", { email: mentor.email, password: PASSWORD }));
    expect(ok.status).toBe(200);
    expect((await json(ok)).redirectTo).toBe("/coach/calls");

    const manager = await staff("manager");
    signInAs(await staff("admin"));
    expect((await updateMember(jsonRequest("/x", "PATCH", { active: false }), byId(String(manager._id)))).status).toBe(200);
    expect((await coachLogin(jsonRequest("/x", "POST", { email: manager.email, password: PASSWORD }))).status).toBe(401);
  });

  it("moves a manager between communities", async () => {
    const manager = await staff("manager");
    await community("growth", [manager._id]);
    await community("design");
    signInAs(await staff("admin"));
    expect((await updateMember(jsonRequest("/x", "PATCH", { communities: ["design"] }), byId(String(manager._id)))).status).toBe(200);
    expect((await Community.findOne({ slug: "growth" }))!.moderatorIds).toHaveLength(0);
    expect((await Community.findOne({ slug: "design" }))!.moderatorIds.map(String)).toEqual([String(manager._id)]);
  });
});

describe("community managers", () => {
  it("only see and change the communities they manage", async () => {
    const manager = await staff("manager");
    await community("growth", [manager._id]);
    await community("design");
    const token = await tokenFor(manager);

    const home = await json(await staffHome(authed("/x", "GET", token)));
    expect(home.communities.map((c: { slug: string }) => c.slug)).toEqual(["growth"]);
    expect(home.calls).toBeNull();

    expect((await appCommunity(authed("/x", "GET", token), bySlug("design"))).status).toBe(404);
    const edit = await appEditCommunity(authed("/x", "PATCH", token, { tagline: "Builders only", rules: "Be kind\nNo spam" }), bySlug("growth"));
    expect(edit.status).toBe(200);
    expect(await Community.findOne({ slug: "growth" })).toMatchObject({ tagline: "Builders only", rules: ["Be kind", "No spam"] });
    expect((await appEditCommunity(authed("/x", "PATCH", token, { tagline: "Mine now" }), bySlug("design"))).status).toBe(404);
  });

  it("remove members and messages only in their own communities", async () => {
    const manager = await staff("manager");
    const { conversationId } = await community("growth", [manager._id]);
    const other = await community("design");
    const token = await tokenFor(manager);
    const member = await createStudent({ communitySlug: "growth" });
    const elsewhere = await createStudent({ communitySlug: "design" });
    const coach = await staff("coach", { communitySlug: "growth" });

    expect((await appRemoveMember(authed("/x", "POST", token, { userId: String(elsewhere._id) }), bySlug("design"))).status).toBe(404);
    expect((await appRemoveMember(authed("/x", "POST", token, { userId: String(coach._id) }), bySlug("growth"))).status).toBe(403);
    expect((await appRemoveMember(authed("/x", "POST", token, { userId: String(member._id) }), bySlug("growth"))).status).toBe(200);
    expect(await User.findById(member._id)).toMatchObject({ communitySlug: null });
    expect((await Community.findOne({ slug: "growth" }))!.bannedIds.map(String)).toContain(String(member._id));

    const mine = await Message.create({ conversationId, authorId: elsewhere._id, text: "spam" });
    const theirs = await Message.create({ conversationId: other.conversationId, authorId: elsewhere._id, text: "hello" });
    signInAs(manager);
    expect((await removeMessageRoute(new Request("http://x", { method: "DELETE" }), byId(String(theirs._id)))).status).toBe(403);
    expect((await removeMessageRoute(new Request("http://x", { method: "DELETE" }), byId(String(mine._id)))).status).toBe(200);
    expect((await Message.findById(mine._id))!.deletedAt).not.toBeNull();
    expect((await Message.findById(theirs._id))!.deletedAt).toBeNull();
  });

  it("handle reports from their communities, and nobody else's", async () => {
    const manager = await staff("manager");
    const { conversationId } = await community("growth", [manager._id]);
    const other = await community("design");
    const token = await tokenFor(manager);
    const author = await createStudent({ communitySlug: "growth" });
    const reporter = await createStudent();
    const inMine = await Message.create({ conversationId, authorId: author._id, text: "rude" });
    const inOther = await Message.create({ conversationId: other.conversationId, authorId: author._id, text: "rude" });
    const mine = await Report.create({ reporterId: reporter._id, targetType: "message", targetId: String(inMine._id), reason: "harassment" });
    const theirs = await Report.create({ reporterId: reporter._id, targetType: "message", targetId: String(inOther._id), reason: "harassment" });

    expect((await appResolveReport(authed("/x", "POST", token, { action: "remove_message" }), byId(String(theirs._id)))).status).toBe(403);
    expect((await Report.findById(theirs._id))!.status).toBe("open");
    expect((await appResolveReport(authed("/x", "POST", token, { action: "remove_message" }), byId(String(mine._id)))).status).toBe(200);
    expect((await Report.findById(mine._id))!.status).toBe("resolved");
  });

  it("can post in every community they manage, and don't need to pay", async () => {
    const manager = await staff("manager", { communitySlug: "growth" });
    await community("growth", [manager._id]);
    await community("design", [manager._id]);
    const { getViewer, chatContext } = jest.requireActual("../../src/lib/chat");
    const viewer = await getViewer(manager.toObject());
    expect(viewer.member).toBe(true);
    const conversation = await communityConversation((await Community.findOne({ slug: "design" }))!);
    expect((await chatContext(conversation.toObject(), viewer)).canPost).toBe(true);
  });
});

describe("mentors", () => {
  it("see only their own calls and write notes only on them", async () => {
    const mentor = await staff("mentor");
    const otherMentor = await staff("mentor");
    const member = await createStudent();
    await Goal.create({ userId: member._id, title: "Land a design role" });
    const start = new Date(Date.now() + 2 * DAY);
    const call = { userId: member._id, minutes: 30, creditMonth: "2026-12", startsAt: start, endsAt: new Date(start.getTime() + 30 * 60_000) };
    await MentorBooking.create({ ...call, mentorId: mentor._id });
    const notMine = await MentorBooking.create({ ...call, mentorId: otherMentor._id });
    const token = await tokenFor(mentor);

    const home = await json(await staffHome(authed("/x", "GET", token)));
    expect(home.communities).toBeNull();
    expect(home.calls.upcoming).toHaveLength(1);
    expect(home.calls.upcoming[0]).toMatchObject({ goals: ["Land a design role"], member: { id: String(member._id) } });

    expect((await appCallNotes(authed("/x", "PATCH", token, { actionItems: ["Hi"] }), byId(String(notMine._id)))).status).toBe(404);
    expect((await appCommunity(authed("/x", "GET", token), bySlug("growth"))).status).toBe(403);
  });

  it("keep members out of the team dashboard", async () => {
    const member = await createStudent({ emailVerified: true });
    expect((await staffHome(authed("/x", "GET", await tokenFor(member)))).status).toBe(403);
  });
});

describe("the logbook", () => {
  it("gives members their own PDF, and the team only members they look after", async () => {
    const member = await createStudent({ emailVerified: true, firstName: "Ada", lastName: "Obi" });
    const goal = await Goal.create({ userId: member._id, title: "Grow on LinkedIn — 5k \u{1F680}" });
    await Task.create({ userId: member._id, goalId: goal._id, day: new Date().toISOString().slice(0, 10), title: "Post", done: true, doneAt: new Date() });

    const own = await myLogbook(authed("/x", "GET", await tokenFor(member)));
    expect(own.status).toBe(200);
    expect(own.headers.get("content-type")).toBe("application/pdf");
    expect(own.headers.get("content-disposition")).toMatch(/ada-obi-logbook-/);
    expect(Buffer.from(await own.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");

    signInAs(await staff("coach"));
    expect((await memberLogbook(new Request("http://x"), byId(String(member._id)))).status).toBe(404);
    signInAs(await staff("manager"));
    expect((await memberLogbook(new Request("http://x"), byId(String(member._id)))).status).toBe(403);
    signInAs(await staff("coach", { isLeadCoach: true }));
    expect((await memberLogbook(new Request("http://x"), byId(String(member._id)))).status).toBe(200);

    const book = await collectLogbook(member._id);
    expect(book!.glance).toMatchObject({ tasksDone: 1, daysShowedUp: 1 });
    expect(book!.goals[0].tasks).toEqual({ planned: 1, done: 1 });
    expect((await renderLogbookPdf(book!)).length).toBeGreaterThan(1000);
  });

  it("keeps text the PDF fonts can draw", () => {
    expect(pdfSafe("“Hi” — ₦5,000 \u{1F680} café")).toBe('"Hi" - NGN 5,000  café');
  });
});

describe("the Brand Doctor", () => {
  it("needs the required answers and tells the team", async () => {
    const member = await createStudent({ emailVerified: true });
    const token = await tokenFor(member);
    const form = await json(await brandDoctorForm(authed("/x", "GET", token)));
    expect(form.questions.length).toBeGreaterThan(3);
    expect(form.freeCall).toBe(true);

    expect((await submitBrandDoctor(authed("/x", "POST", token, { answers: { "known-for": 3 } }))).status).toBe(400);
    expect(teamEmail).not.toHaveBeenCalled();

    const answers = { "known-for": 2, where: ["LinkedIn", "Not a choice"], posting: "Rarely", blocker: "I don’t have time", goal: "Bring me clients" };
    const sent = await submitBrandDoctor(authed("/x", "POST", token, { answers }));
    expect(sent.status).toBe(201);
    const saved = await BrandDoctorSubmission.findOne({ userId: member._id });
    expect(saved!.answers.find((a: { questionId: string }) => a.questionId === "where").answer).toEqual(["LinkedIn"]);
    expect(teamEmail).toHaveBeenCalledTimes(1);
    expect(teamEmail.mock.calls[0][0].to).toBe("doctor@ourtalento.com");
    expect(memberEmail).toHaveBeenCalledTimes(1);
    expect(memberEmail.mock.calls[0][0]).toMatchObject({ email: member.email, replyTo: "doctor@ourtalento.com" });
  });

  it("gives one free call per checkup, at most once every 30 days, even without a membership", async () => {
    const mentor = await staff("mentor");
    await MentorProfile.create({ userId: mentor._id, published: true, isKickoffMentor: true, callTypes: [{ minutes: 30, calEventTypeId: 1, credits: 1 }] });
    cal.mockImplementation(async ({ start }) => ({ uid: `cal-${Math.random()}`, start, end: new Date(new Date(start).getTime() + 30 * 60_000).toISOString() }) as never);
    const member = await createStudent({ emailVerified: true });
    const token = await tokenFor(member);
    const answers = { "known-for": 4, where: ["Instagram"], posting: "Never", blocker: "I’m scared to be seen", goal: "Grow an audience" };
    const first = (await json(await submitBrandDoctor(authed("/x", "POST", token, { answers })))).id;
    const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

    const booked = await bookCall(authed("/x", "POST", token, { mentorId: String(mentor._id), minutes: 30, start: at(2), brandDoctorId: first }));
    expect(booked.status).toBe(201);
    expect(await MentorBooking.findOne({ userId: member._id })).toMatchObject({ credits: 0 });
    expect((await BrandDoctorSubmission.findById(first))!.bookingId).not.toBeNull();

    // The same checkup can't be used twice, and a new one within 30 days isn't free.
    expect((await bookCall(authed("/x", "POST", token, { mentorId: String(mentor._id), minutes: 30, start: at(3), brandDoctorId: first }))).status).toBe(402);
    const second = (await json(await submitBrandDoctor(authed("/x", "POST", token, { answers })))).id;
    expect((await bookCall(authed("/x", "POST", token, { mentorId: String(mentor._id), minutes: 30, start: at(4), brandDoctorId: second }))).status).toBe(402);

    // A paying member pays credits for that one instead.
    await Membership.create({ userId: member._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
    expect((await bookCall(authed("/x", "POST", token, { mentorId: String(mentor._id), minutes: 30, start: at(5), brandDoctorId: second }))).status).toBe(201);
    expect(await MentorBooking.countDocuments({ userId: member._id, credits: 1, brandDoctorId: null })).toBe(1);
  });

  it("lets only admins and the lead coach change the questions", async () => {
    const questions = [{ prompt: "Ready?", type: "single", options: ["Yes"] }];
    signInAs(await staff("coach"));
    expect((await saveQuestions(jsonRequest("/x", "PUT", { questions }))).status).toBe(403);
    signInAs(await staff("admin"));
    expect((await saveQuestions(jsonRequest("/x", "PUT", { questions }))).status).toBe(400);
    const saved = await saveQuestions(jsonRequest("/x", "PUT", { questions: [{ prompt: "Ready?", type: "single", options: "Yes\nNo" }] }));
    expect(saved.status).toBe(200);
    expect((await json(saved)).questions).toEqual([expect.objectContaining({ id: "ready", options: ["Yes", "No"] })]);
  });
});
