import { GET as listMessages, POST as postMessage } from "../../src/app/api/app/v1/conversations/[id]/messages/route";
import { GET as appInbox } from "../../src/app/api/app/v1/staff/support/route";
import { GET as mySupport } from "../../src/app/api/app/v1/support/route";
import { GET as portalInbox } from "../../src/app/api/coach/support/route";
import { GET as portalChat, POST as portalReply } from "../../src/app/api/coach/support/[id]/messages/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendPushToMany } from "../../src/lib/app-push";
import { sendSupportMessageEmail } from "../../src/lib/mailer";
import { getCurrentUserDocument } from "../../src/lib/server-auth";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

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
  sendSupportMessageEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.setTimeout(30_000);

const currentUser = jest.mocked(getCurrentUserDocument);
const pushMany = jest.mocked(sendPushToMany);
const email = jest.mocked(sendSupportMessageEmail);
const json = async (response: Response) => (await response.json()).data;
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

let count = 0;
async function member() {
  count += 1;
  const user = await createStudent({ emailVerified: true, firstName: `Kemi${count}`, username: `kemi${count}x` });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}
async function staff(role: "support" | "manager" | "admin" | "coach", extra: Record<string, unknown> = {}) {
  count += 1;
  const user = await User.create({
    role,
    firstName: `${role}${count}`,
    lastName: "Team",
    email: `${role}${count}@example.com`,
    passwordHash: "hashed",
    emailVerified: true,
    coachActive: true,
    ...extra,
  });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}

async function openSupport(token: string) {
  return (await json(await mySupport(authed("/api/app/v1/support", "GET", token)))).conversation.id as string;
}
async function say(chat: string, token: string, text: string) {
  return postMessage(authed(`/api/app/v1/conversations/${chat}/messages`, "POST", token, { text }), byId(chat));
}

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
});
afterAll(disconnectDatabase);

describe("customer support chat", () => {
  it("gives each member one support chat that only they and support can read", async () => {
    const kemi = await member();
    const tobi = await member();
    const agent = await staff("support");
    const manager = await staff("manager");

    const chat = await openSupport(kemi.token);
    expect(await openSupport(kemi.token)).toBe(chat);
    expect(await openSupport(tobi.token)).not.toBe(chat);

    expect((await say(chat, kemi.token, "I can’t open my book")).status).toBe(201);
    // Another member and a community manager can't read or write in it.
    expect((await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", tobi.token), byId(chat))).status).toBe(404);
    expect((await say(chat, tobi.token, "hi")).status).toBe(404);
    expect((await say(chat, manager.token, "hi")).status).toBe(404);
    // Support reads and answers it from the app.
    const page = await json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", agent.token), byId(chat)));
    expect(page.messages.map((m: { text: string }) => m.text)).toEqual(["I can’t open my book"]);
    expect((await say(chat, agent.token, "Sorry about that! Try again now.")).status).toBe(201);
  });

  it("alerts support by push and one email per burst, and pushes the member when support replies", async () => {
    const kemi = await member();
    const agent = await staff("support");
    const admin = await staff("admin");
    const chat = await openSupport(kemi.token);

    await say(chat, kemi.token, "Hello?");
    await say(chat, kemi.token, "Anyone there?");
    // Support staff get pushed every time; admins aren't bothered while support exists.
    const pushed = pushMany.mock.calls.flatMap(([list]) => list.map((p) => p.userId));
    expect(pushed.filter((id) => id === agent.id)).toHaveLength(2);
    expect(pushed).not.toContain(admin.id);
    // One email for the burst, not one per message.
    expect(email).toHaveBeenCalledTimes(1);
    expect(email.mock.calls[0][0]).toMatchObject({ to: agent.user.email, preview: "Hello?" });

    pushMany.mockClear();
    await say(chat, agent.token, "Yes, I’m here");
    expect(pushMany.mock.calls.flatMap(([list]) => list.map((p) => p.userId))).toEqual([kemi.id]);
  });

  it("emails admins when nobody has the support role yet", async () => {
    const kemi = await member();
    const admin = await staff("admin");
    await say(await openSupport(kemi.token), kemi.token, "Help");
    expect(email.mock.calls[0][0]).toMatchObject({ to: admin.user.email });
  });

  it("lists waiting chats for support in the portal and the app, and lets them reply on the web", async () => {
    const kemi = await member();
    const agent = await staff("support");
    const coach = await staff("coach");
    const chat = await openSupport(kemi.token);
    await say(chat, kemi.token, "Payment question");

    // The app inbox is only for support and admins.
    expect((await appInbox(authed("/api/app/v1/staff/support", "GET", kemi.token))).status).toBe(403);
    expect((await appInbox(authed("/api/app/v1/staff/support", "GET", coach.token))).status).toBe(403);
    const inApp = await json(await appInbox(authed("/api/app/v1/staff/support?waiting=1", "GET", agent.token)));
    expect(inApp.waiting).toBe(1);
    expect(inApp.chats[0]).toMatchObject({ id: chat, awaiting: true, unread: 1, member: { id: kemi.id } });

    // The portal: coaches can't open it; support can read and reply.
    currentUser.mockResolvedValue(coach.user as never);
    expect((await portalInbox(new Request("http://localhost/api/coach/support"))).status).toBe(403);
    currentUser.mockResolvedValue(agent.user as never);
    const listed = await json(await portalInbox(new Request("http://localhost/api/coach/support")));
    expect(listed.chats).toHaveLength(1);
    const read = await json(await portalChat(new Request(`http://localhost/api/coach/support/${chat}/messages`), byId(chat)));
    expect(read.messages[0].text).toBe("Payment question");
    const reply = await portalReply(
      new Request(`http://localhost/api/coach/support/${chat}/messages`, { method: "POST", body: JSON.stringify({ text: "Sorted!" }) }),
      byId(chat)
    );
    expect(reply.status).toBe(201);

    const after = await json(await portalInbox(new Request("http://localhost/api/coach/support?waiting=1")));
    expect(after).toMatchObject({ chats: [], waiting: 0 });
    // The member sees the reply.
    const theirs = await json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", kemi.token), byId(chat)));
    expect(theirs.messages.map((m: { text: string }) => m.text)).toEqual(["Payment question", "Sorted!"]);
  });

  it("stops a deactivated support person from answering", async () => {
    const kemi = await member();
    const agent = await staff("support", { coachActive: false });
    const chat = await openSupport(kemi.token);
    await say(chat, kemi.token, "Hi");
    expect((await say(chat, agent.token, "hello")).status).not.toBe(201);
  });
});
