import { DELETE as deletePersonRoute, PATCH as personAction } from "../../src/app/api/admin/people/[id]/route";
import { GET as getChat } from "../../src/app/api/app/v1/conversations/[id]/route";
import { POST as openDm } from "../../src/app/api/app/v1/conversations/dm/route";
import { GET as listMessages, POST as postMessage } from "../../src/app/api/app/v1/conversations/[id]/messages/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendAccountStatusEmail } from "../../src/lib/mailer";
import { getSession } from "../../src/lib/session";
import { Membership } from "../../src/models/Membership";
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
jest.mock("../../src/lib/mailer", () => ({
  ...jest.requireActual("../../src/lib/mailer"),
  sendAccountStatusEmail: jest.fn().mockResolvedValue(undefined),
}));

const session = jest.mocked(getSession);
const statusEmail = jest.mocked(sendAccountStatusEmail);
const DAY = 24 * 60 * 60 * 1000;
const PASSKEY = "test-account-passkey";
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const json = async (response: Response) => (await response.json()).data;

function req(method: string, body?: unknown, token?: string) {
  return new Request("http://localhost/x", {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

let count = 0;
async function person(overrides: Record<string, unknown> = {}) {
  count += 1;
  const user = await createStudent({
    email: `s${count}@example.com`,
    emailVerified: true,
    firstName: `Tobi${count}`,
    username: `tobi${count}x`,
    communitySlug: "growth",
    ...overrides,
  });
  await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}

async function signInAdmin() {
  const boss = await createStudent({ email: "boss@example.com", role: "admin", firstName: "Ada", emailVerified: true });
  session.mockResolvedValue({ userId: String(boss._id), role: "admin", email: boss.email, emailVerified: true, iat: Math.floor(Date.now() / 1000) - 60 } as never);
  return boss;
}

beforeAll(() => {
  process.env.ACCOUNT_ACTION_PASSKEY = PASSKEY;
});
beforeEach(async () => {
  await resetDatabase();
  statusEmail.mockClear();
  session.mockResolvedValue(null);
});
afterAll(async () => {
  await disconnectDatabase();
});

describe("account status emails", () => {
  it("emails the person when suspended, when it's lifted and when the account is removed", async () => {
    await signInAdmin();
    const { user, id } = await person();
    expect((await personAction(req("PATCH", { action: "suspend", reason: "Spam", passkey: PASSKEY }), byId(id))).status).toBe(200);
    expect(statusEmail).toHaveBeenLastCalledWith({ email: user.email, firstName: user.firstName, status: "suspended", reason: "Spam" });
    expect((await personAction(req("PATCH", { action: "restore", passkey: PASSKEY }), byId(id))).status).toBe(200);
    expect(statusEmail).toHaveBeenLastCalledWith({ email: user.email, firstName: user.firstName, status: "restored", reason: undefined });
    expect((await deletePersonRoute(req("DELETE", { passkey: PASSKEY }), byId(id))).status).toBe(200);
    expect(statusEmail).toHaveBeenLastCalledWith({ email: user.email, firstName: user.firstName, status: "deleted", reason: undefined });
    expect(statusEmail).toHaveBeenCalledTimes(3);
  });

  it("still suspends when the email fails", async () => {
    await signInAdmin();
    const { id } = await person();
    statusEmail.mockRejectedValueOnce(new Error("SMTP down"));
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect((await personAction(req("PATCH", { action: "suspend", passkey: PASSKEY }), byId(id))).status).toBe(200);
    expect((await User.findById(id).lean<{ suspendedAt: Date | null }>())!.suspendedAt).toBeTruthy();
  });
});

describe("chatting with a suspended person", () => {
  it("shows them as suspended, still delivers messages, and they see them once it's lifted", async () => {
    const ada = await person();
    const bola = await person();
    const chat = (await json(await openDm(req("POST", { userId: bola.id }, ada.token)))).conversation.id as string;
    await User.updateOne({ _id: bola.id }, { suspendedAt: new Date() });

    const view = await json(await getChat(req("GET", undefined, ada.token), byId(chat)));
    expect(view.conversation.other.suspended).toBe(true);
    expect(view.canPost).toBe(true);
    expect((await postMessage(req("POST", { text: "Hope you're okay" }, ada.token), byId(chat))).status).toBe(201);

    await User.updateOne({ _id: bola.id }, { suspendedAt: null });
    const theirs = await json(await listMessages(req("GET", undefined, bola.token), byId(chat)));
    expect(theirs.messages.map((m: { text: string }) => m.text)).toContain("Hope you're okay");
    const after = await json(await getChat(req("GET", undefined, ada.token), byId(chat)));
    expect(after.conversation.other.suspended).toBe(false);
  });
});

describe("community manager tag", () => {
  it("marks community managers as cm on their messages and as the other person in a direct message", async () => {
    const cm = await person({ role: "manager" });
    const ada = await person();
    const chat = (await json(await openDm(req("POST", { userId: cm.id }, ada.token)))).conversation;
    expect(chat.other.role).toBe("cm");
    const { conversation } = await json(await openDm(req("POST", { userId: ada.id }, cm.token)));
    expect((await postMessage(req("POST", { text: "Welcome!" }, cm.token), byId(conversation.id))).status).toBe(201);
    const list = await json(await listMessages(req("GET", undefined, ada.token), byId(conversation.id)));
    expect(list.messages.find((m: { text: string }) => m.text === "Welcome!").author.role).toBe("cm");
  });
});
