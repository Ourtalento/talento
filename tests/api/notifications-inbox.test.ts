import { GET as listInbox } from "../../src/app/api/app/v1/notifications/route";
import { POST as readOne } from "../../src/app/api/app/v1/notifications/[id]/read/route";
import { POST as readAll } from "../../src/app/api/app/v1/notifications/read-all/route";
import { PATCH as updateMe } from "../../src/app/api/app/v1/me/route";
import { POST as unsubscribe } from "../../src/app/api/unsubscribe/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { categoryForUrl, sendPushToUser } from "../../src/lib/app-push";
import { emailFromUnsubscribeToken, unsubscribeToken } from "../../src/lib/email-optout";
import { DeviceToken } from "../../src/models/DeviceToken";
import { EmailOptOut } from "../../src/models/EmailOptOut";
import { Notification } from "../../src/models/Notification";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));

const fetchMock = jest.fn();
global.fetch = fetchMock as unknown as typeof fetch;

/** Expo answers "ok" for every phone it was given. */
function expoAcceptsAll() {
  fetchMock.mockImplementation(async (_url: string, init: { body: string }) => ({
    ok: true,
    json: async () => ({ data: (JSON.parse(init.body) as unknown[]).map(() => ({ status: "ok" })) }),
  }));
}

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (response: Response) => (await response.json()).data;

async function member(overrides: Record<string, unknown> = {}) {
  const user = await createStudent({ emailVerified: true, ...overrides });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}

beforeEach(async () => {
  await resetDatabase();
  fetchMock.mockReset();
  expoAcceptsAll();
});

afterAll(disconnectDatabase);

describe("saving every push to the inbox", () => {
  it("saves the notification, then sends it to the person's phones", async () => {
    const ada = await member();
    await DeviceToken.create({ userId: ada.user._id, token: "ExponentPushToken[ada]", platform: "ios" });

    const result = await sendPushToUser(ada.id, { title: "Payment received", body: "Welcome in.", data: { url: "/membership" } });

    expect(result).toEqual({ sent: 1, saved: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const saved = await Notification.findOne({ userId: ada.user._id }).lean<{ title: string; url: string; category: string; readAt: Date | null }>();
    expect(saved).toMatchObject({ title: "Payment received", url: "/membership", category: "payments", readAt: null });
    const [message] = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(message.data).toEqual({ url: "/membership", notificationId: String((saved as unknown as { _id: unknown })._id) });
  });

  it("keeps it in the inbox even with no phone, and can skip the phone or the inbox", async () => {
    const ada = await member();
    await DeviceToken.create({ userId: ada.user._id, token: "ExponentPushToken[ada]", platform: "android" });

    expect(await sendPushToUser(ada.id, { title: "Inbox only", body: "" }, { deliver: false })).toEqual({ sent: 0, saved: true });
    expect(fetchMock).not.toHaveBeenCalled();

    expect(await sendPushToUser(ada.id, { title: "Chat", body: "hi", data: { url: "/chat/1" } }, { save: false })).toEqual({ sent: 1, saved: false });
    expect(await Notification.countDocuments({ userId: ada.user._id })).toBe(1);
  });

  it("files notifications by the screen they open", () => {
    expect(categoryForUrl("/order/OT-1")).toBe("payments");
    expect(categoryForUrl("/library")).toBe("payments");
    expect(categoryForUrl("/chat/abc")).toBe("community");
    expect(categoryForUrl("/message-requests")).toBe("community");
    expect(categoryForUrl("/goals")).toBe("reminders");
    expect(categoryForUrl("")).toBe("reminders");
  });
});

describe("the inbox API", () => {
  it("shows only your own notifications, newest first, with the unread count and pages", async () => {
    const ada = await member();
    const bola = await member();
    for (let i = 1; i <= 3; i += 1) await sendPushToUser(ada.id, { title: `Ada ${i}`, body: "" }, { deliver: false });
    await sendPushToUser(bola.id, { title: "Bola's", body: "" }, { deliver: false });

    const first = await json(await listInbox(authed("/api/app/v1/notifications?limit=2", "GET", ada.token)));
    expect(first.notifications.map((n: { title: string }) => n.title)).toEqual(["Ada 3", "Ada 2"]);
    expect(first.unread).toBe(3);
    expect(first.nextCursor).toBeTruthy();

    const second = await json(await listInbox(authed(`/api/app/v1/notifications?limit=2&before=${first.nextCursor}`, "GET", ada.token)));
    expect(second.notifications.map((n: { title: string }) => n.title)).toEqual(["Ada 1"]);
    expect(second.nextCursor).toBeNull();
  });

  it("needs a signed-in person", async () => {
    const response = await listInbox(new Request("http://localhost/api/app/v1/notifications"));
    expect(response.status).toBe(401);
  });

  it("marks one as read, never someone else's, and marks all as read", async () => {
    const ada = await member();
    const bola = await member();
    await sendPushToUser(ada.id, { title: "One", body: "" }, { deliver: false });
    await sendPushToUser(ada.id, { title: "Two", body: "" }, { deliver: false });
    const [two] = (await json(await listInbox(authed("/api/app/v1/notifications", "GET", ada.token)))).notifications;

    const stranger = await readOne(authed(`/api/app/v1/notifications/${two.id}/read`, "POST", bola.token), byId(two.id));
    expect(stranger.status).toBe(404);

    const read = await json(await readOne(authed(`/api/app/v1/notifications/${two.id}/read`, "POST", ada.token), byId(two.id)));
    expect(read).toMatchObject({ notification: { id: two.id, read: true }, unread: 1 });

    expect(await json(await readAll(authed("/api/app/v1/notifications/read-all", "POST", ada.token)))).toEqual({ unread: 0 });
    expect(await Notification.countDocuments({ userId: ada.user._id, readAt: null })).toBe(0);
  });
});

describe("announcement settings", () => {
  it("are on by default, can be turned off, and turning email back on undoes an unsubscribe", async () => {
    const ada = await member({ email: "ada@example.com" });
    await EmailOptOut.create({ email: "ada@example.com" });

    const off = await json(await updateMe(authed("/api/app/v1/me", "PATCH", ada.token, { announcements: { push: false } })));
    expect(off.user.announcements).toEqual({ push: false, email: true });

    const bad = await updateMe(authed("/api/app/v1/me", "PATCH", ada.token, { announcements: { email: "yes" } }));
    expect(bad.status).toBe(400);

    await updateMe(authed("/api/app/v1/me", "PATCH", ada.token, { announcements: { email: true } }));
    expect(await EmailOptOut.exists({ email: "ada@example.com" })).toBeNull();
  });
});

describe("unsubscribe links", () => {
  it("only work for the address they were made for", () => {
    const token = unsubscribeToken("Ada@Example.com");
    expect(emailFromUnsubscribeToken(token)).toBe("ada@example.com");
    const [, signature] = token.split(".");
    const forged = `${Buffer.from("bola@example.com").toString("base64url")}.${signature}`;
    expect(emailFromUnsubscribeToken(forged)).toBeNull();
    expect(emailFromUnsubscribeToken("nonsense")).toBeNull();
  });

  it("unsubscribe by one click, for accounts and plain addresses", async () => {
    await member({ email: "ada@example.com" });

    const response = await unsubscribe(new Request(`http://localhost/api/unsubscribe?t=${unsubscribeToken("ada@example.com")}`, { method: "POST" }));
    expect(response.status).toBe(200);
    expect(await EmailOptOut.exists({ email: "ada@example.com" })).toBeTruthy();
    const ada = await User.findOne({ email: "ada@example.com" }).lean<{ announcementPrefs: { email: boolean } }>();
    expect(ada?.announcementPrefs.email).toBe(false);

    await unsubscribe(new Request(`http://localhost/api/unsubscribe?t=${unsubscribeToken("guest@example.com")}`, { method: "POST" }));
    expect(await EmailOptOut.exists({ email: "guest@example.com" })).toBeTruthy();
  });

  it("redirects the confirm form back to the page, and rejects a bad link", async () => {
    const form = new URLSearchParams({ t: unsubscribeToken("ada@example.com") });
    const done = await unsubscribe(
      new Request("http://localhost/api/unsubscribe", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form })
    );
    expect(done.status).toBe(303);
    expect(done.headers.get("location")).toBe("http://localhost/unsubscribe?done=1");

    const bad = await unsubscribe(new Request("http://localhost/api/unsubscribe?t=abc.def", { method: "POST" }));
    expect(bad.status).toBe(400);
    expect(await EmailOptOut.countDocuments()).toBe(1);
  });
});
