import { GET as getChat } from "../../src/app/api/app/v1/conversations/[id]/route";
import { GET as listMessages, POST as postMessage } from "../../src/app/api/app/v1/conversations/[id]/messages/route";
import { POST as typing } from "../../src/app/api/app/v1/conversations/[id]/typing/route";
import { GET as getCommunity } from "../../src/app/api/app/v1/communities/[slug]/route";
import { PUT as block } from "../../src/app/api/app/v1/blocks/[id]/route";
import { POST as hideMessage } from "../../src/app/api/app/v1/messages/[id]/hide/route";
import { GET as messageInfo } from "../../src/app/api/app/v1/messages/[id]/info/route";
import { POST as markRead } from "../../src/app/api/app/v1/conversations/[id]/read/route";
import { POST as react } from "../../src/app/api/app/v1/messages/[id]/react/route";
import { DELETE as deleteMessage } from "../../src/app/api/app/v1/messages/[id]/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendPushToMany } from "../../src/lib/app-push";
import { Community } from "../../src/models/Community";
import { ChatTyping } from "../../src/models/ChatTyping";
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

const DAY = 24 * 60 * 60 * 1000;

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const byId = (id: string) => ({ params: Promise.resolve({ id }) });
const bySlug = (slug: string) => ({ params: Promise.resolve({ slug }) });
const json = async (response: Response) => (await response.json()).data;

let count = 0;
async function person({ paid = true } = {}) {
  count += 1;
  const user = await createStudent({ emailVerified: true, track: "consulting", firstName: `Kemi${count}`, username: `kemi${count}x`, communitySlug: "growth" });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}

async function growthChat(token: string) {
  const data = await json(await getCommunity(authed("/api/app/v1/communities/growth", "GET", token), bySlug("growth")));
  return data.community.conversationId as string;
}
const say = async (chat: string, token: string, text: string) =>
  (await json(await postMessage(authed(`/api/app/v1/conversations/${chat}/messages`, "POST", token, { text }), byId(chat)))).message;
const reactTo = (id: string, token: string, emoji: string | null) => react(authed(`/api/app/v1/messages/${id}/react`, "POST", token, { emoji }), byId(id));
const messagesOf = async (chat: string, token: string) => json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", token), byId(chat)));

jest.setTimeout(30_000);

beforeAll(async () => {
  await resetDatabase();
}, 30_000);
beforeEach(async () => {
  await resetDatabase();
  delete process.env.ABLY_API_KEY;
});
afterAll(async () => {
  await disconnectDatabase();
});

describe("reactions", () => {
  it("gives each person one reaction, swaps it, takes it off, and shows who picked what", async () => {
    const ada = await person();
    const bola = await person();
    const chi = await person();
    const chat = await growthChat(ada.token);
    const msg = await say(chat, ada.token, "Shipped my portfolio today");
    expect(msg.reactions).toEqual([]);

    expect((await json(await reactTo(msg.id, bola.token, "❤️"))).reactions).toEqual([{ emoji: "❤️", count: 1, mine: true }]);
    await reactTo(msg.id, chi.token, "❤️");
    // Bola changes her mind: still one reaction from her.
    await reactTo(msg.id, bola.token, "😂");

    const seenByAda = (await messagesOf(chat, ada.token)).messages.find((m: { id: string }) => m.id === msg.id);
    expect(seenByAda.reactions).toEqual([
      { emoji: "❤️", count: 1, mine: false },
      { emoji: "😂", count: 1, mine: false },
    ]);
    const seenByChi = (await messagesOf(chat, chi.token)).messages.find((m: { id: string }) => m.id === msg.id);
    expect(seenByChi.reactions.find((r: { emoji: string }) => r.emoji === "❤️").mine).toBe(true);

    expect((await json(await reactTo(msg.id, bola.token, null))).reactions).toEqual([{ emoji: "❤️", count: 1, mine: false }]);
  });

  it("refuses other emoji, chats the person can't read, and removed messages", async () => {
    const ada = await person();
    const outsider = await person({ paid: false });
    const chat = await growthChat(ada.token);
    const msg = await say(chat, ada.token, "Hello");

    expect((await reactTo(msg.id, ada.token, "🍕")).status).toBe(400);
    expect((await reactTo(msg.id, outsider.token, "❤️")).status).toBe(403);

    await deleteMessage(authed(`/api/app/v1/messages/${msg.id}`, "DELETE", ada.token), byId(msg.id));
    expect((await reactTo(msg.id, ada.token, "❤️")).status).toBe(404);
  });
});

describe("typing", () => {
  it("shows who is typing to others, not to themselves, and stops when they send", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await growthChat(ada.token);

    expect((await typing(authed(`/api/app/v1/conversations/${chat}/typing`, "POST", bola.token), byId(chat))).status).toBe(200);
    expect((await messagesOf(chat, ada.token)).typing.map((p: { id: string }) => p.id)).toEqual([bola.id]);
    expect((await messagesOf(chat, bola.token)).typing).toEqual([]);

    await say(chat, bola.token, "Done typing");
    expect((await messagesOf(chat, ada.token)).typing).toEqual([]);
  });

  it("forgets typing after a few seconds and hides people the viewer blocked", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await growthChat(ada.token);

    await typing(authed(`/api/app/v1/conversations/${chat}/typing`, "POST", bola.token), byId(chat));
    await block(authed(`/api/app/v1/blocks/${bola.id}`, "PUT", ada.token), byId(bola.id));
    expect((await messagesOf(chat, ada.token)).typing).toEqual([]);

    const ceo = await person();
    await ChatTyping.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await messagesOf(chat, ceo.token)).typing).toEqual([]);
  });

  it("can't be sent by someone who can't read the chat", async () => {
    const ada = await person();
    const outsider = await person({ paid: false });
    const chat = await growthChat(ada.token);
    expect((await typing(authed(`/api/app/v1/conversations/${chat}/typing`, "POST", outsider.token), byId(chat))).status).toBe(403);
    expect(await ChatTyping.countDocuments()).toBe(0);
  });
});

describe("online count", () => {
  it("counts members seen in the last few minutes", async () => {
    const ada = await person();
    const bola = await person();
    const away = await person();
    const chat = await growthChat(ada.token);
    await growthChat(bola.token);
    await User.updateOne({ _id: away.user._id }, { $set: { lastSeenAt: new Date(Date.now() - 60 * 60 * 1000) } });

    const data = await json(await getChat(authed(`/api/app/v1/conversations/${chat}`, "GET", ada.token), byId(chat)));
    expect(data.onlineCount).toBe(2);
  });
});

describe("deleting messages", () => {
  it("deletes for everyone (own messages) or just for me (any message)", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await growthChat(ada.token);
    const mine = await say(chat, ada.token, "Oops, wrong chat");
    const hers = await say(chat, bola.token, "Hi all");

    // Bola can't delete Ada's message for everyone.
    expect((await deleteMessage(authed(`/api/app/v1/messages/${mine.id}`, "DELETE", bola.token), byId(mine.id))).status).toBe(403);
    expect((await deleteMessage(authed(`/api/app/v1/messages/${mine.id}`, "DELETE", ada.token), byId(mine.id))).status).toBe(200);
    const seen = (await messagesOf(chat, bola.token)).messages.find((m: { id: string }) => m.id === mine.id);
    expect(seen).toMatchObject({ deleted: true, text: "" });

    // Ada hides Bola's message for herself; Bola still sees it.
    expect((await hideMessage(authed(`/api/app/v1/messages/${hers.id}/hide`, "POST", ada.token), byId(hers.id))).status).toBe(200);
    expect((await messagesOf(chat, ada.token)).messages.some((m: { id: string }) => m.id === hers.id)).toBe(false);
    expect((await messagesOf(chat, bola.token)).messages.some((m: { id: string }) => m.id === hers.id)).toBe(true);
  });
});

describe("message info", () => {
  it("shows the author who has seen their message and when", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await growthChat(ada.token);
    const mine = await say(chat, ada.token, "Who's in for Friday?");
    const info = async (token: string) => messageInfo(authed(`/api/app/v1/messages/${mine.id}/info`, "GET", token), byId(mine.id));

    expect((await json(await info(ada.token))).seenBy).toEqual([]);
    await markRead(authed(`/api/app/v1/conversations/${chat}/read`, "POST", bola.token), byId(chat));
    const after = await json(await info(ada.token));
    expect(after.seenBy).toHaveLength(1);
    expect(after.seenBy[0].person.id).toBe(bola.id);
    expect(typeof after.seenBy[0].at).toBe("string");
    expect(after.sentAt).toBeTruthy();
    // Only the author can see it.
    expect((await info(bola.token)).status).toBe(403);
  }, 20_000);
});

describe("@all", () => {
  it("pings everyone when a moderator uses it, and is plain text for others", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await growthChat(ada.token);
    const pushMany = jest.mocked(sendPushToMany);

    pushMany.mockClear();
    await say(chat, bola.token, "Hello @all");
    const plain = pushMany.mock.calls.flatMap((c) => c[0]).map((p) => p.push.title);
    expect(plain.some((t) => /mentioned everyone/.test(t))).toBe(false);

    await Community.updateOne({ slug: "growth" }, { $addToSet: { moderatorIds: ada.user._id } });
    pushMany.mockClear();
    await say(chat, ada.token, "Live class in 10 minutes @all");
    const sent = pushMany.mock.calls.flatMap((c) => c[0]);
    expect(sent.map((p) => p.userId)).toContain(bola.id);
    expect(sent.find((p) => p.userId === bola.id)?.push.title).toMatch(/mentioned everyone/);
  });
});
