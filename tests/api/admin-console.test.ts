import { GET as auditExport } from "../../src/app/api/admin/audit/export/route";
import { DELETE as deletePersonRoute, GET as personRoute, PATCH as personAction } from "../../src/app/api/admin/people/[id]/route";
import { DELETE as endSession } from "../../src/app/api/admin/sessions/[id]/route";
import { POST as appLogin } from "../../src/app/api/app/v1/auth/login/route";
import { POST as refresh } from "../../src/app/api/app/v1/auth/refresh/route";
import { GET as me } from "../../src/app/api/app/v1/me/route";
import { POST as webLogin } from "../../src/app/api/auth/login/route";
import { DELETE as deleteLibrary, PATCH as hideLibrary } from "../../src/app/api/coach/catalogue/library/[slug]/route";
import { DELETE as deleteCommunityRoute, PATCH as listCommunity } from "../../src/app/api/coach/communities/[slug]/route";
import { POST as clearChatRoute } from "../../src/app/api/coach/communities/[slug]/clear-chat/route";
import { POST as cancelCall } from "../../src/app/api/coach/mentor-bookings/[id]/cancel/route";
import { calendarBookings } from "../../src/lib/admin-bookings";
import { listPeople, listAppSessions } from "../../src/lib/admin-people";
import { listAudit, securityOverview } from "../../src/lib/admin-security";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendPushToUser } from "../../src/lib/app-push";
import { hashPassword } from "../../src/lib/password";
import { getSession } from "../../src/lib/session";
import { AppRefreshToken } from "../../src/models/AppRefreshToken";
import { AuditLog } from "../../src/models/AuditLog";
import { Community } from "../../src/models/Community";
import { Conversation } from "../../src/models/Conversation";
import { DeviceToken } from "../../src/models/DeviceToken";
import { Entitlement } from "../../src/models/Entitlement";
import { LibraryItem } from "../../src/models/LibraryItem";
import { Membership } from "../../src/models/Membership";
import { MentorBooking } from "../../src/models/MentorBooking";
import { Message } from "../../src/models/Message";
import { MessageSeen } from "../../src/models/MessageSeen";
import { Report } from "../../src/models/Report";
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

const session = jest.mocked(getSession);
const push = jest.mocked(sendPushToUser);
const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = "Correct-horse-9";

const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const bySlug = (slug: string) => ({ params: Promise.resolve({ slug }) });
const json = async (response: Response) => (await response.json()) as { success: boolean; data: never; message?: string };

function req(url: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", "user-agent": "jest", "x-forwarded-for": "203.0.113.9", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Signs the website cookie in as this person, issued `secondsAgo` ago. */
function signInAs(user: { _id: unknown; role: string; email: string }, secondsAgo = 60) {
  session.mockResolvedValue({
    userId: String(user._id),
    role: user.role,
    email: user.email,
    emailVerified: true,
    firstName: "x",
    lastName: "y",
    iat: Math.floor((Date.now() - secondsAgo * 1000) / 1000),
  } as never);
}

let count = 0;
async function account(overrides: Record<string, unknown> = {}) {
  count += 1;
  return createStudent({
    email: `p${count}@example.com`,
    firstName: `Pat${count}`,
    lastName: "Lee",
    emailVerified: true,
    passwordHash: await hashPassword(PASSWORD),
    ...overrides,
  });
}

const admin = () => account({ role: "admin", firstName: "Ada", lastName: "Admin" });

const PASSKEY = "test-account-passkey";
beforeAll(() => {
  process.env.ACCOUNT_ACTION_PASSKEY = PASSKEY;
});

beforeEach(async () => {
  await resetDatabase();
  session.mockResolvedValue(null);
  push.mockClear();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("sign-ins in the audit log", () => {
  it("records good and failed sign-ins with the address they came from", async () => {
    const person = await account();
    expect((await appLogin(req("/api/app/v1/auth/login", "POST", { email: person.email, password: "wrong" }))).status).toBe(401);
    expect((await appLogin(req("/api/app/v1/auth/login", "POST", { email: "nobody@example.com", password: "x" }))).status).toBe(401);
    expect((await appLogin(req("/api/app/v1/auth/login", "POST", { email: person.email, password: PASSWORD }))).status).toBe(200);

    const rows = await AuditLog.find().sort({ createdAt: 1 }).lean<{ action: string; severity: string; ip: string; summary: string }[]>();
    expect(rows.map((r) => r.action)).toEqual(["auth.login_failed", "auth.login_failed", "auth.login"]);
    expect(rows[0]).toMatchObject({ severity: "warning", ip: "203.0.113.9" });
    expect(rows[1].summary).toMatch(/nobody@example.com: no such account/);

    const overview = await securityOverview();
    expect(overview).toMatchObject({ signIns: 1, failed: 2 });
    expect(overview.failedByIp[0]).toMatchObject({ ip: "203.0.113.9", attempts: 2 });
  });
});

describe("suspending and signing out", () => {
  it("only admins can act on people", async () => {
    const coach = await account({ role: "coach", isLeadCoach: true });
    const member = await account();
    signInAs(coach);
    expect((await personAction(req("/x", "PATCH", { action: "suspend" }), byId(String(member._id)))).status).toBe(403);
    signInAs(member);
    expect((await personRoute(req("/x", "GET"), byId(String(member._id)))).status).toBe(403);
    session.mockResolvedValue(null);
    expect((await endSession(req("/x", "DELETE"), byId(String(member._id)))).status).toBe(401);
  });

  it("a suspended person is signed out of the app and can't sign in until it's lifted", async () => {
    const boss = await admin();
    const member = await account();
    const tokens = await issueAppTokens(member.toObject(), "Pixel 8");
    await DeviceToken.create({ userId: member._id, token: "ExponentPushToken[abc]", platform: "android" });
    const bearer = { Authorization: `Bearer ${tokens.accessToken}` };
    expect((await me(req("/api/app/v1/me", "GET", undefined, bearer))).status).toBe(200);

    signInAs(boss);
    const done = await personAction(req("/x", "PATCH", { action: "suspend", reason: "Spam in the community", passkey: PASSKEY }), byId(String(member._id)));
    expect(done.status).toBe(200);

    const blocked = await me(req("/api/app/v1/me", "GET", undefined, bearer));
    expect(blocked.status).toBe(401);
    expect((await json(blocked)).message).toMatch(/suspended/);
    expect((await refresh(req("/api/app/v1/auth/refresh", "POST", { refreshToken: tokens.refreshToken }))).status).toBe(401);
    expect(await DeviceToken.countDocuments({ userId: member._id })).toBe(0);

    const login = await appLogin(req("/api/app/v1/auth/login", "POST", { email: member.email, password: PASSWORD }));
    expect(login.status).toBe(403);
    expect((await webLogin(req("/api/auth/login", "POST", { email: member.email, password: PASSWORD }))).status).toBe(403);

    const audit = await AuditLog.findOne({ action: "people.suspend" }).lean<{ summary: string; actorEmail: string; severity: string }>();
    expect(audit).toMatchObject({ actorEmail: boss.email, severity: "warning" });
    expect(audit!.summary).toMatch(/Spam in the community/);
    expect((await listPeople({ status: "suspended" })).people.map((p) => p.id)).toEqual([String(member._id)]);

    expect((await personAction(req("/x", "PATCH", { action: "restore" }), byId(String(member._id)))).status).toBe(403);
    expect((await personAction(req("/x", "PATCH", { action: "restore", passkey: PASSKEY }), byId(String(member._id)))).status).toBe(200);
    expect((await appLogin(req("/api/app/v1/auth/login", "POST", { email: member.email, password: PASSWORD }))).status).toBe(200);
  });

  it("won't suspend or delete yourself or another admin", async () => {
    const boss = await admin();
    const other = await admin();
    signInAs(boss);
    const self = await personAction(req("/x", "PATCH", { action: "suspend" }), byId(String(boss._id)));
    expect(self.status).toBe(400);
    expect((await personAction(req("/x", "PATCH", { action: "suspend", passkey: PASSKEY }), byId(String(other._id)))).status).toBe(400);
    expect((await deletePersonRoute(req("/x", "DELETE", { passkey: PASSKEY }), byId(String(other._id)))).status).toBe(400);
  });

  it("sign out everywhere ends older website and app sessions, not new ones", async () => {
    const boss = await admin();
    const member = await account();
    const old = await issueAppTokens(member.toObject(), "iPhone");
    signInAs(boss);
    expect((await personAction(req("/x", "PATCH", { action: "sign_out" }), byId(String(member._id)))).status).toBe(200);

    expect((await me(req("/api/app/v1/me", "GET", undefined, { Authorization: `Bearer ${old.accessToken}` }))).status).toBe(401);
    expect((await refresh(req("/api/app/v1/auth/refresh", "POST", { refreshToken: old.refreshToken }))).status).toBe(401);

    // A website cookie from before the sign-out no longer counts.
    signInAs(member, 120);
    expect((await me(req("/api/app/v1/me", "GET"))).status).toBe(401);

    // Signing in again afterwards works.
    await User.updateOne({ _id: member._id }, { sessionsRevokedAt: new Date(Date.now() - 5000) });
    const fresh = await issueAppTokens(member.toObject(), "iPhone");
    expect((await me(req("/api/app/v1/me", "GET", undefined, { Authorization: `Bearer ${fresh.accessToken}` }))).status).toBe(200);
  });

  it("lists app sign-ins and ends one", async () => {
    const boss = await admin();
    const member = await account();
    await issueAppTokens(member.toObject(), "Pixel 8");
    await issueAppTokens(member.toObject(), "iPad");
    const sessions = await listAppSessions();
    expect(sessions.map((s) => s.device).sort()).toEqual(["Pixel 8", "iPad"]);

    signInAs(boss);
    const pixel = sessions.find((s) => s.device === "Pixel 8")!;
    expect((await endSession(req("/x", "DELETE"), byId(pixel.id))).status).toBe(200);
    expect((await endSession(req("/x", "DELETE"), byId(pixel.id))).status).toBe(404);
    expect(await AppRefreshToken.countDocuments({ userId: member._id, revokedAt: null })).toBe(1);

    const detail = (await json(await personRoute(req("/x", "GET"), byId(String(member._id))))).data as { sessions: { device: string }[]; history: { summary: string }[] };
    expect(detail.sessions.map((s) => s.device)).toEqual(["iPad"]);
    expect(detail.history[0].summary).toMatch(/Ended an app sign-in .* on Pixel 8/);
  });
});

describe("deleting an account", () => {
  it("needs the account passkey, then removes their details like the app does", async () => {
    const boss = await admin();
    const member = await account({ communitySlug: "growth", phone: "0800" });
    await Membership.create({ userId: member._id, plan: "monthly", accessEndsAt: new Date(Date.now() + 30 * DAY) }).catch(() => undefined);
    await issueAppTokens(member.toObject(), "Pixel");
    signInAs(boss);

    // Typing their email is no longer enough.
    expect((await deletePersonRoute(req("/x", "DELETE", { confirm: member.email }), byId(String(member._id)))).status).toBe(403);
    expect((await deletePersonRoute(req("/x", "DELETE", { passkey: "wrong" }), byId(String(member._id)))).status).toBe(403);
    expect((await User.findById(member._id))!.deletedAt ?? null).toBeNull();
    expect((await deletePersonRoute(req("/x", "DELETE", { passkey: PASSKEY }), byId(String(member._id)))).status).toBe(200);

    const after = await User.findById(member._id).lean<{ firstName: string; email: string; phone: string; deletedAt: Date | null; communitySlug: string | null }>();
    expect(after).toMatchObject({ firstName: "Deleted", phone: "", communitySlug: null });
    expect(after!.email).toMatch(/deleted\.ourtalento\.invalid$/);
    expect(after!.deletedAt).toBeInstanceOf(Date);
    expect(await AppRefreshToken.countDocuments({ userId: member._id, revokedAt: null })).toBe(0);
    expect(await AuditLog.countDocuments({ action: "people.delete", severity: "critical" })).toBe(1);
  });
});

describe("the account passkey", () => {
  it("locks an admin out of suspending and deleting after 5 wrong passkeys", async () => {
    const boss = await admin();
    const member = await account();
    signInAs(boss);
    for (let i = 0; i < 5; i++) {
      expect((await personAction(req("/x", "PATCH", { action: "suspend", passkey: `guess-${i}` }), byId(String(member._id)))).status).toBe(403);
    }
    expect(await AuditLog.countDocuments({ action: "people.passkey_failed", severity: "warning" })).toBe(5);

    // Even the right passkey waits out the 15 minutes.
    const locked = await deletePersonRoute(req("/x", "DELETE", { passkey: PASSKEY }), byId(String(member._id)));
    expect(locked.status).toBe(429);
    expect((await User.findById(member._id))!.deletedAt ?? null).toBeNull();

    await AuditLog.collection.updateMany({ action: "people.passkey_failed" }, { $set: { createdAt: new Date(Date.now() - 16 * 60 * 1000) } });
    expect((await personAction(req("/x", "PATCH", { action: "suspend", passkey: PASSKEY }), byId(String(member._id)))).status).toBe(200);
  });

  it("refuses everything while no passkey is set up", async () => {
    const boss = await admin();
    const member = await account();
    signInAs(boss);
    delete process.env.ACCOUNT_ACTION_PASSKEY;
    try {
      expect((await deletePersonRoute(req("/x", "DELETE", { passkey: "" }), byId(String(member._id)))).status).toBe(503);
    } finally {
      process.env.ACCOUNT_ACTION_PASSKEY = PASSKEY;
    }
  });
});

describe("communities", () => {
  async function seedCommunities() {
    await Community.create([
      { slug: "growth", name: "Growth", initials: "GR", published: true, position: 0 },
      { slug: "ghana", name: "Ghana Community", initials: "GH", published: true, position: 1 },
    ]);
  }

  it("the lead coach can hide and delete one; members go back to choosing", async () => {
    await seedCommunities();
    const lead = await account({ role: "coach", isLeadCoach: true });
    const member = await account({ communitySlug: "ghana" });
    const ghana = await Community.findOne({ slug: "ghana" });
    await Conversation.create({ kind: "community", communityId: ghana!._id, name: "Ghana Community" });
    signInAs(lead);

    expect((await listCommunity(req("/x", "PATCH", { published: false }), bySlug("ghana"))).status).toBe(200);
    expect((await Community.findOne({ slug: "ghana" }))!.published).toBe(false);

    expect((await deleteCommunityRoute(req("/x", "DELETE", { confirm: "Ghana" }), bySlug("ghana"))).status).toBe(400);
    const done = await deleteCommunityRoute(req("/x", "DELETE", { confirm: "ghana community" }), bySlug("ghana"));
    expect(done.status).toBe(200);
    expect((await json(done)).data).toEqual({ members: 1 });

    expect(await Community.exists({ slug: "ghana" })).toBeNull();
    expect((await User.findById(member._id))!.communitySlug).toBeNull();
    expect((await Conversation.findOne({ communityId: ghana!._id }))!.archivedAt).toBeInstanceOf(Date);
    expect((await AuditLog.find({ category: "community" }).lean<{ action: string }[]>()).map((r) => r.action).sort()).toEqual([
      "community.delete",
      "community.hide",
    ]);
  });

  it("other coaches can't, and the last community can't be deleted", async () => {
    await seedCommunities();
    const coach = await account({ role: "coach" });
    signInAs(coach);
    expect((await deleteCommunityRoute(req("/x", "DELETE", { confirm: "Growth" }), bySlug("growth"))).status).toBe(403);

    signInAs(await admin());
    expect((await deleteCommunityRoute(req("/x", "DELETE", { confirm: "Growth" }), bySlug("growth"))).status).toBe(200);
    const last = await deleteCommunityRoute(req("/x", "DELETE", { confirm: "Ghana Community" }), bySlug("ghana"));
    expect(last.status).toBe(400);
    expect((await json(last)).message).toMatch(/at least one/);
  });

  it("an admin can clear one community's chat history; other chats and members stay", async () => {
    await seedCommunities();
    const member = await account({ communitySlug: "ghana" });
    const [ghana, growth] = await Promise.all([Community.findOne({ slug: "ghana" }), Community.findOne({ slug: "growth" })]);
    const [ghanaChat, growthChat] = await Conversation.create([
      { kind: "community", communityId: ghana!._id, name: "Ghana Community", lastMessageAt: new Date(), lastMessagePreview: "hi" },
      { kind: "community", communityId: growth!._id, name: "Growth" },
    ]);
    const [first, second] = await Message.create([
      { conversationId: ghanaChat._id, authorId: member._id, text: "one" },
      { conversationId: ghanaChat._id, authorId: member._id, text: "two" },
    ]);
    const kept = await Message.create({ conversationId: growthChat._id, authorId: member._id, text: "stays" });
    await MessageSeen.create({ messageId: first._id, userId: member._id, at: new Date() });
    const report = await Report.create({ reporterId: member._id, targetType: "message", targetId: String(second._id), reason: "spam" });

    signInAs(await admin());
    expect((await clearChatRoute(req("/x", "POST", { confirm: "Ghana" }), bySlug("ghana"))).status).toBe(400);
    expect(await Message.countDocuments({ conversationId: ghanaChat._id })).toBe(2);

    const done = await clearChatRoute(req("/x", "POST", { confirm: "ghana community" }), bySlug("ghana"));
    expect(done.status).toBe(200);
    expect((await json(done)).data).toEqual({ messages: 2 });

    expect(await Message.countDocuments({ conversationId: ghanaChat._id })).toBe(0);
    expect(await Message.exists({ _id: kept._id })).not.toBeNull();
    expect(await MessageSeen.countDocuments({ messageId: first._id })).toBe(0);
    expect((await Report.findById(report._id))!.status).toBe("resolved");
    const chat = await Conversation.findById(ghanaChat._id).lean<{ lastMessageAt: Date | null; lastMessagePreview: string }>();
    expect(chat).toMatchObject({ lastMessageAt: null, lastMessagePreview: "" });
    expect((await User.findById(member._id))!.communitySlug).toBe("ghana");
    expect(await AuditLog.exists({ action: "community.clear_chat" })).not.toBeNull();
  });

  it("only admins and the lead coach can clear a chat", async () => {
    await seedCommunities();
    const ghana = await Community.findOne({ slug: "ghana" });
    const chat = await Conversation.create({ kind: "community", communityId: ghana!._id, name: "Ghana Community" });
    const author = await account({ communitySlug: "ghana" });
    await Message.create({ conversationId: chat._id, authorId: author._id, text: "hello" });

    signInAs(await account({ role: "coach" }));
    expect((await clearChatRoute(req("/x", "POST", { confirm: "Ghana Community" }), bySlug("ghana"))).status).toBe(403);
    signInAs(author);
    expect((await clearChatRoute(req("/x", "POST", { confirm: "Ghana Community" }), bySlug("ghana"))).status).toBeGreaterThanOrEqual(401);
    expect(await Message.countDocuments({ conversationId: chat._id })).toBe(1);

    signInAs(await account({ role: "coach", isLeadCoach: true }));
    expect((await clearChatRoute(req("/x", "POST", { confirm: "Ghana Community" }), bySlug("ghana"))).status).toBe(200);
    expect(await Message.countDocuments({ conversationId: chat._id })).toBe(0);
  });
});

describe("library", () => {
  it("hides any item but deletes only items nobody owns", async () => {
    signInAs(await admin());
    const buyer = await account();
    const owned = await LibraryItem.create({ slug: "cv-kit", title: "CV kit", type: "template", access: "paid", priceNgn: 5000, published: true });
    const spare = await LibraryItem.create({ slug: "draft", title: "Draft", type: "ebook", access: "free", published: false });
    await Entitlement.create({ userId: buyer._id, itemId: owned._id, source: "purchase" });

    expect((await hideLibrary(req("/x", "PATCH", { published: false }), bySlug("cv-kit"))).status).toBe(200);
    expect((await LibraryItem.findById(owned._id))!.published).toBe(false);

    const refused = await deleteLibrary(req("/x", "DELETE"), bySlug("cv-kit"));
    expect(refused.status).toBe(409);
    expect((await json(refused)).message).toMatch(/1 person owns this item/);
    expect((await deleteLibrary(req("/x", "DELETE"), bySlug("draft"))).status).toBe(200);
    expect(await LibraryItem.exists({ _id: spare._id })).toBeNull();
  });
});

describe("bookings", () => {
  async function call(startsIn: number) {
    const member = await account();
    const mentor = await account({ role: "coach" });
    const startsAt = new Date(Date.now() + startsIn);
    const booking = await MentorBooking.create({
      userId: member._id,
      mentorId: mentor._id,
      minutes: 30,
      credits: 1,
      creditMonth: "2026-12",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    });
    return { member, mentor, booking };
  }

  it("shows calls on the calendar and lets an admin cancel one with credits back", async () => {
    const { member, booking } = await call(2 * 60 * 60 * 1000);
    const rows = await calendarBookings(new Date(Date.now() - DAY), new Date(Date.now() + DAY));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "mentor", status: "booked", cancellable: true });
    expect(rows[0].people).toMatch(/with/);

    signInAs(await admin());
    const done = await cancelCall(req("/x", "POST", { reason: "Mentor is ill." }), byId(String(booking._id)));
    expect(done.status).toBe(200);
    const after = await MentorBooking.findById(booking._id);
    expect(after).toMatchObject({ status: "cancelled", creditsRefunded: true, cancelledBy: "admin", cancelReason: "Mentor is ill." });
    expect(push).toHaveBeenCalledWith(member._id, expect.objectContaining({ title: "Call cancelled" }));
    expect(await AuditLog.countDocuments({ action: "booking.cancel" })).toBe(1);
    expect((await cancelCall(req("/x", "POST", {}), byId(String(booking._id)))).status).toBe(409);
  });

  it("a mentor who isn't the lead coach can't cancel from the calendar", async () => {
    const { mentor, booking } = await call(2 * 60 * 60 * 1000);
    signInAs(mentor);
    expect((await cancelCall(req("/x", "POST", {}), byId(String(booking._id)))).status).toBe(403);
  });
});

describe("audit log reading", () => {
  it("filters, and the CSV download is admins only", async () => {
    const boss = await admin();
    const member = await account();
    signInAs(boss);
    await personAction(req("/x", "PATCH", { action: "sign_out" }), byId(String(member._id)));
    await appLogin(req("/api/app/v1/auth/login", "POST", { email: member.email, password: "nope" }));

    expect((await listAudit({ category: "auth" })).entries.map((e) => e.action)).toEqual(["auth.login_failed"]);
    expect((await listAudit({ q: member.firstName })).total).toBe(2);

    const csv = await auditExport(req("/api/admin/audit/export?category=security", "GET"));
    expect(csv.headers.get("content-type")).toMatch(/text\/csv/);
    const text = await csv.text();
    expect(text.split("\n")).toHaveLength(2);
    expect(text).toMatch(/people.sign_out/);

    // The member's old session ended with "sign out everywhere"; someone else is refused too.
    signInAs(member);
    expect((await auditExport(req("/api/admin/audit/export", "GET"))).status).toBe(401);
    signInAs(await account());
    expect((await auditExport(req("/api/admin/audit/export", "GET"))).status).toBe(403);
  }, 20_000);
});
