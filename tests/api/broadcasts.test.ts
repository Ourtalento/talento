import { POST as createRoute } from "../../src/app/api/coach/broadcasts/route";
import { POST as previewRoute } from "../../src/app/api/coach/broadcasts/preview/route";
import { POST as sendRoute } from "../../src/app/api/coach/broadcasts/[id]/send/route";
import { GET as peopleRoute } from "../../src/app/api/coach/broadcasts/people/route";
import { parseEmailList, resolveAudience, withCircleAccess } from "../../src/lib/broadcasts";
import { getCircleAccess } from "../../src/lib/circle";
import { sendAnnouncementEmail } from "../../src/lib/mailer";
import { getCurrentUserDocument } from "../../src/lib/server-auth";
import { Broadcast } from "../../src/models/Broadcast";
import { BroadcastRecipient } from "../../src/models/BroadcastRecipient";
import { DeviceToken } from "../../src/models/DeviceToken";
import { EmailOptOut } from "../../src/models/EmailOptOut";
import { Engagement } from "../../src/models/Engagement";
import { Membership } from "../../src/models/Membership";
import { Notification } from "../../src/models/Notification";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/server-auth", () => ({ getCurrentUserDocument: jest.fn() }));
jest.mock("../../src/lib/mailer", () => ({ sendAnnouncementEmail: jest.fn().mockResolvedValue(undefined) }));

const signedIn = jest.mocked(getCurrentUserDocument);
const mail = jest.mocked(sendAnnouncementEmail);
const fetchMock = jest.fn();
global.fetch = fetchMock as unknown as typeof fetch;

const DAY = 24 * 60 * 60 * 1000;
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (response: Response) => (await response.json()).data;

async function team(overrides: Record<string, unknown> = {}) {
  return User.create({
    firstName: "Precious",
    lastName: "Evans",
    email: `team${Math.random()}@example.com`,
    passwordHash: "hashed",
    role: "coach",
    emailVerified: true,
    ...overrides,
  });
}

async function paidStudent(overrides: Record<string, unknown> = {}) {
  const user = await createStudent(overrides);
  await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  return user;
}

const announcement = (body: Record<string, unknown> = {}) => ({
  title: "Bootcamp opens",
  message: "Doors open on Monday.",
  push: true,
  email: true,
  audience: "all",
  ...body,
});

async function createAndSendAll(body: Record<string, unknown> = {}) {
  const created = await json(await createRoute(jsonRequest("/api/coach/broadcasts", "POST", announcement(body))));
  let progress;
  do {
    progress = await json(await sendRoute(jsonRequest(`/api/coach/broadcasts/${created.id}/send`, "POST", {}), byId(created.id)));
  } while (!progress.done);
  return { id: created.id as string, progress };
}

beforeEach(async () => {
  await resetDatabase();
  mail.mockReset().mockResolvedValue(undefined);
  fetchMock.mockReset().mockImplementation(async (_url: string, init: { body: string }) => ({
    ok: true,
    json: async () => ({ data: (JSON.parse(init.body) as unknown[]).map(() => ({ status: "ok" })) }),
  }));
  signedIn.mockResolvedValue(await team({ isLeadCoach: true }));
});

afterAll(disconnectDatabase);

describe("who can send", () => {
  it("lets admins and the lead coach send, but not other coaches or members", async () => {
    await createStudent();
    const admin = await User.create({ firstName: "A", lastName: "Dmin", email: "admin@example.com", passwordHash: "x", role: "admin" });
    signedIn.mockResolvedValueOnce(admin);
    expect((await previewRoute(jsonRequest("/x", "POST", announcement()))).status).toBe(200);

    signedIn.mockResolvedValueOnce(await team());
    expect((await createRoute(jsonRequest("/x", "POST", announcement()))).status).toBe(403);

    signedIn.mockResolvedValueOnce(await createStudent());
    expect((await createRoute(jsonRequest("/x", "POST", announcement()))).status).toBe(403);

    signedIn.mockResolvedValueOnce(null);
    expect((await peopleRoute(new Request("http://localhost/x?q=st"))).status).toBe(401);
    expect(await Broadcast.countDocuments()).toBe(0);
  });

  it("refuses an announcement without a channel, title or audience", async () => {
    expect((await createRoute(jsonRequest("/x", "POST", announcement({ push: false, email: false })))).status).toBe(400);
    expect((await createRoute(jsonRequest("/x", "POST", announcement({ title: "" })))).status).toBe(400);
    expect((await createRoute(jsonRequest("/x", "POST", announcement({ audience: "everyone" })))).status).toBe(400);
    expect((await createRoute(jsonRequest("/x", "POST", announcement({ url: "https://evil.example" })))).status).toBe(400);
    expect((await createRoute(jsonRequest("/x", "POST", announcement({ audience: "emails", emails: "ada@example.com, nope" })))).status).toBe(400);
  });
});

describe("audiences", () => {
  it("works out Growth Circle access the same way as getCircleAccess", async () => {
    const users = [
      await paidStudent(),
      await createStudent({ paymentStatus: true, accessStatus: "active", accessEndDate: new Date(Date.now() + 10 * DAY) }),
      await createStudent(),
      await team(),
      await team({ coachActive: false }),
    ];
    const lapsed = await createStudent();
    await Membership.create({ userId: lapsed._id, accessEndsAt: new Date(Date.now() - DAY), paidMonths: 1 });
    const programme = await createStudent();
    await Engagement.create({ userId: programme._id, offer: "brand_build", status: "in_progress", paidAt: new Date(), totalPrice: 500000 });
    users.push(lapsed, programme);

    const bulk = await withCircleAccess(users.map((u) => u.toObject()));
    for (const user of users) {
      expect([String(user._id), bulk.has(String(user._id))]).toEqual([String(user._id), (await getCircleAccess(user)).hasAccess]);
    }
  });

  it("splits members into paying and non-paying, leaving out the team and deleted accounts", async () => {
    const paid = await paidStudent({ email: "paid@example.com" });
    await createStudent({ email: "free@example.com" });
    await createStudent({ email: "gone@example.com", deletedAt: new Date() });
    await team({ email: "coach@example.com" });

    const emailsOf = async (audience: "all" | "paid" | "unpaid") =>
      (await resolveAudience({ audience, userIds: [], emails: [] })).map((r) => r.email).sort();
    expect(await emailsOf("all")).toEqual(["free@example.com", "paid@example.com"]);
    expect(await emailsOf("paid")).toEqual(["paid@example.com"]);
    expect(await emailsOf("unpaid")).toEqual(["free@example.com"]);

    const chosen = await resolveAudience({ audience: "users", userIds: [String(paid._id)], emails: [] });
    expect(chosen.map((r) => r.email)).toEqual(["paid@example.com"]);
  });

  it("takes pasted addresses once each, matching accounts where they exist", async () => {
    const { valid, invalid } = parseEmailList("Ada@Example.com, guest@example.com;\nada@example.com <x@y.co> nope");
    expect(valid).toEqual(["ada@example.com", "guest@example.com", "x@y.co"]);
    expect(invalid).toEqual(["nope"]);

    const ada = await createStudent({ email: "ada@example.com" });
    const recipients = await resolveAudience({ audience: "emails", userIds: [], emails: valid });
    expect(recipients.map((r) => [r.email, r.userId ? String(r.userId) : null])).toEqual([
      ["ada@example.com", String(ada._id)],
      ["guest@example.com", null],
      ["x@y.co", null],
    ]);
  });
});

describe("preview", () => {
  it("counts people, phones and opt-outs before anything is sent", async () => {
    const withPhone = await createStudent();
    await DeviceToken.create({ userId: withPhone._id, token: "ExponentPushToken[a]", platform: "ios" });
    const pushOff = await createStudent({ announcementPrefs: { push: false, email: true } });
    await DeviceToken.create({ userId: pushOff._id, token: "ExponentPushToken[b]", platform: "ios" });
    await createStudent({ announcementPrefs: { push: true, email: false } });
    const unsubscribed = await createStudent();
    await EmailOptOut.create({ email: unsubscribed.email });

    const { preview } = await json(await previewRoute(jsonRequest("/x", "POST", announcement())));
    expect(preview).toEqual({
      recipients: 4,
      accounts: 4,
      push: { inbox: 4, phones: 1, optedOut: 1 },
      email: { reach: 2, optedOut: 2 },
      invalidEmails: [],
    });
    expect(mail).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await Notification.countDocuments()).toBe(0);
  });
});

describe("sending", () => {
  it("pushes, fills the inbox and emails, skipping what people turned off, and keeps a record", async () => {
    const ada = await createStudent({ email: "ada@example.com" });
    await DeviceToken.create({ userId: ada._id, token: "ExponentPushToken[ada]", platform: "ios" });
    const quiet = await createStudent({ email: "quiet@example.com", announcementPrefs: { push: false, email: false } });
    await DeviceToken.create({ userId: quiet._id, token: "ExponentPushToken[quiet]", platform: "ios" });
    await EmailOptOut.create({ email: "guest@example.com" });

    const { id, progress } = await createAndSendAll({ audience: "emails", emails: "ada@example.com quiet@example.com guest@example.com new@example.com", url: "/library" });

    expect(progress).toMatchObject({ pending: 0, sent: 4, failed: 0, done: true });
    // Only Ada's phone: quiet turned push off.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)[0]).toMatchObject({ to: "ExponentPushToken[ada]", data: { url: "/library" } });
    // Both account holders get it in the inbox, filed as an announcement.
    const inbox = await Notification.find({ broadcastId: id }).lean<{ userId: unknown; category: string }[]>();
    expect(inbox.map((n) => String(n.userId)).sort()).toEqual([String(ada._id), String(quiet._id)].sort());
    expect(inbox.every((n) => n.category === "announcements")).toBe(true);
    // Email: Ada and the new address; quiet turned it off, guest unsubscribed.
    expect(mail.mock.calls.map(([m]) => m.email).sort()).toEqual(["ada@example.com", "new@example.com"]);
    expect(mail.mock.calls[0][0].unsubscribePageUrl).toMatch(/\/unsubscribe\?t=/);

    const record = await Broadcast.findById(id).lean<{ finishedAt: Date | null }>();
    expect(record).toMatchObject({ status: "done", recipients: 4, pushed: 1, inboxed: 2, emailed: 2, optedOutPush: 1, optedOutEmail: 2, failed: 0 });
    expect(record?.finishedAt).toBeTruthy();
  });

  it("never sends to anyone twice when batches run at the same time", async () => {
    for (let i = 0; i < 12; i += 1) await createStudent();
    const created = await json(await createRoute(jsonRequest("/x", "POST", announcement({ push: false }))));
    const batch = () => sendRoute(jsonRequest("/x", "POST", {}), byId(created.id));
    await Promise.all([batch(), batch(), batch()]);
    await batch();

    const emailed = mail.mock.calls.map(([m]) => m.email);
    expect(emailed).toHaveLength(12);
    expect(new Set(emailed).size).toBe(12);
    expect(await Broadcast.findById(created.id).lean()).toMatchObject({ status: "done", emailed: 12 });
  });

  it("retries a failed email without pushing again, and counts it after three tries", async () => {
    const ada = await createStudent({ email: "ada@example.com" });
    await DeviceToken.create({ userId: ada._id, token: "ExponentPushToken[ada]", platform: "ios" });
    mail.mockRejectedValue(new Error("SMTP down"));

    const { id, progress } = await createAndSendAll();

    expect(progress).toMatchObject({ sent: 0, failed: 1, done: true });
    expect(mail).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await Notification.countDocuments({ broadcastId: id })).toBe(1);
    expect(await Broadcast.findById(id).lean()).toMatchObject({ pushed: 1, inboxed: 1, emailed: 0, failed: 1 });
    expect(await BroadcastRecipient.findOne({ broadcastId: id }).lean()).toMatchObject({ status: "failed", error: "SMTP down" });
  });

  it("finds people to pick by name or email", async () => {
    await createStudent({ firstName: "Chiamaka", lastName: "Obi", email: "chi@example.com" });
    await createStudent({ firstName: "Tunde", email: "tunde@example.com" });
    const { people } = await json(await peopleRoute(new Request("http://localhost/x?q=chiamaka obi")));
    expect(people.map((p: { email: string }) => p.email)).toEqual(["chi@example.com"]);
  });
});
