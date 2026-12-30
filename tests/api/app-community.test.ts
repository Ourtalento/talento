import { POST as accept } from "../../src/app/api/app/v1/conversations/[id]/accept/route";
import { GET as communityMembers } from "../../src/app/api/app/v1/communities/[slug]/members/route";
import { POST as decline } from "../../src/app/api/app/v1/conversations/[id]/decline/route";
import { GET as listMessages, POST as postMessage } from "../../src/app/api/app/v1/conversations/[id]/messages/route";
import { POST as markReadRoute } from "../../src/app/api/app/v1/conversations/[id]/read/route";
import { PATCH as chatSettings } from "../../src/app/api/app/v1/conversations/[id]/settings/route";
import { POST as openDm } from "../../src/app/api/app/v1/conversations/dm/route";
import { GET as listConversations } from "../../src/app/api/app/v1/conversations/route";
import { GET as getCommunity } from "../../src/app/api/app/v1/communities/[slug]/route";
import { POST as joinCommunity } from "../../src/app/api/app/v1/communities/[slug]/join/route";
import { POST as leaveCommunity } from "../../src/app/api/app/v1/communities/[slug]/leave/route";
import { POST as createGoal } from "../../src/app/api/app/v1/goals/route";
import { GET as listCommunities } from "../../src/app/api/app/v1/communities/route";
import { PUT as block } from "../../src/app/api/app/v1/blocks/[id]/route";
import { POST as cheer } from "../../src/app/api/app/v1/messages/[id]/cheer/route";
import { DELETE as deleteMessage } from "../../src/app/api/app/v1/messages/[id]/route";
import { PATCH as patchMe } from "../../src/app/api/app/v1/me/route";
import { GET as getPerson } from "../../src/app/api/app/v1/people/[id]/route";
import { GET as searchPeople } from "../../src/app/api/app/v1/people/route";
import { POST as realtimeToken } from "../../src/app/api/app/v1/realtime/token/route";
import { POST as report } from "../../src/app/api/app/v1/reports/route";
import { GET as usernameCheck } from "../../src/app/api/app/v1/usernames/[handle]/route";
import { GET as stickerSheet } from "../../src/app/api/app/v1/stickers/route";
import { POST as saveStickerRoute } from "../../src/app/api/app/v1/stickers/mine/route";
import { DELETE as removeStickerRoute } from "../../src/app/api/app/v1/stickers/mine/[id]/route";
import { createStickerPack, deleteStickerPack, listStickerPacks, updateStickerPack } from "../../src/lib/stickers";
import { Message } from "../../src/models/Message";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendPushToMany, sendPushToUser } from "../../src/lib/app-push";
import { createPod, resolveReport } from "../../src/lib/community-admin";
import { tidyCommunities } from "../../src/lib/communities";
import { Goal } from "../../src/models/Goal";
import { Community } from "../../src/models/Community";
import { Membership } from "../../src/models/Membership";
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

const push = jest.mocked(sendPushToUser);
const pushMany = jest.mocked(sendPushToMany);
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
async function person({ paid = true, community = "growth" as string | null, ...overrides }: Record<string, unknown> = {}) {
  count += 1;
  const user = await createStudent({
    emailVerified: true,
    track: "consulting",
    firstName: `Ada${count}`,
    username: `ada${count}x`,
    communitySlug: community,
    ...overrides,
  });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken, id: String(user._id) };
}

async function lead() {
  return User.create({
    firstName: "Precious",
    lastName: "Evans",
    email: `lead${Math.random()}@example.com`,
    passwordHash: "hashed",
    phone: "08000000000",
    role: "coach",
    isLeadCoach: true,
    emailVerified: true,
  });
}

async function homeChat(token: string, slug = "growth") {
  const data = await json(await getCommunity(authed(`/api/app/v1/communities/${slug}`, "GET", token), bySlug(slug)));
  return data.community.conversationId as string;
}

const say = (id: string, token: string, body: Record<string, unknown>) =>
  postMessage(authed(`/api/app/v1/conversations/${id}/messages`, "POST", token, body), byId(id));

const dmWith = async (token: string, userId: string) =>
  json(await openDm(authed("/api/app/v1/conversations/dm", "POST", token, { userId })));

// The first connection and model indexes take a while on a busy machine.
beforeAll(async () => {
  await resetDatabase();
}, 30_000);

beforeEach(async () => {
  await resetDatabase();
  push.mockClear();
  delete process.env.ABLY_API_KEY;
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("communities", () => {
  it("puts everyone in the Open Community, members in Growth, and lets them switch the one they picked", async () => {
    const ada = await person({ community: null });
    const listed = await json(await listCommunities(authed("/api/app/v1/communities", "GET", ada.token)));
    expect(listed.communities.map((c: { id: string }) => c.id)).toEqual(
      ["growth", "open", "career", "business", "personal-brand", "skill", "faith", "health", "spain"]
    );
    expect(listed.homeId).toBeNull();
    expect(listed.memberOf).toEqual(["growth", "open"]);
    expect(listed.communities.find((c: { id: string }) => c.id === "open")).toMatchObject({ isMember: true, joinedBy: "everyone" });
    expect(listed.communities.find((c: { id: string }) => c.id === "growth")).toMatchObject({ isMember: true, joinedBy: "payment" });
    expect(listed.communities.find((c: { id: string }) => c.id === "career")).toMatchObject({ isMember: false, joinedBy: "choice" });

    const joined = await joinCommunity(authed("/api/app/v1/communities/spain/join", "POST", ada.token), bySlug("spain"));
    expect(joined.status).toBe(200);
    expect((await User.findById(ada.id))?.communitySlug).toBe("spain");

    const home = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    expect(home.communities.map((c: { communityId: string }) => c.communityId)).toEqual(["growth", "spain", "open"]);
    expect(home.home.title).toBe("Growth Community");
    expect(home.home.subtitle).toBe("1 member");

    // Joining the Open Community changes nothing, and it can't be left.
    expect((await joinCommunity(authed("/api/app/v1/communities/open/join", "POST", ada.token), bySlug("open"))).status).toBe(200);
    expect((await User.findById(ada.id))?.communitySlug).toBe("spain");
    expect((await leaveCommunity(authed("/api/app/v1/communities/open/leave", "POST", ada.token), bySlug("open"))).status).toBe(400);
  });

  it("asks free members to pay before they get into the Growth Community", async () => {
    const free = await person({ paid: false, community: null });
    const listed = await json(await listCommunities(authed("/api/app/v1/communities", "GET", free.token)));
    expect(listed.memberOf).toEqual(["open"]);
    expect(listed.communities.find((c: { id: string }) => c.id === "growth")).toMatchObject({ isMember: false, joinedBy: "payment" });
    const tried = await joinCommunity(authed("/api/app/v1/communities/growth/join", "POST", free.token), bySlug("growth"));
    expect(tried.status).toBe(402);
    expect((await tried.json()).message).toMatch(/Join the Growth Circle/);
    const inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", free.token)));
    expect(inbox.communities.map((c: { communityId: string }) => c.communityId)).toEqual(["open"]);
  });

  it("joins the community for the focus picked in setup, and no longer shows the Beginner Circle", async () => {
    const ada = await person({ paid: false, community: null });
    const made = await createGoal(authed("/api/app/v1/goals", "POST", ada.token, { title: "Grow my audience", focus: "personal-brand" }));
    expect(made.status).toBe(201);
    expect((await User.findById(ada.id))?.communitySlug).toBe("personal-brand");
    // A later goal with another focus doesn't move them: they switch in the app.
    await createGoal(authed("/api/app/v1/goals", "POST", ada.token, { title: "Get promoted", focus: "career" }));
    expect((await User.findById(ada.id))?.communitySlug).toBe("personal-brand");

    // People already set up: the Beginner Circle goes, and they join their first goal's focus.
    await Community.create({ slug: "beginner-circle", name: "Beginner Circle", initials: "BC", access: "open" });
    const old = await person({ paid: false, community: "beginner-circle" });
    await Goal.create({ userId: old.user._id, title: "Start a business", focus: "business" });
    const picked = await person({ paid: false, community: "career" });
    await Goal.create({ userId: picked.user._id, title: "Learn design", focus: "skill" });
    await tidyCommunities();
    expect((await User.findById(old.id))?.communitySlug).toBe("business");
    expect((await User.findById(picked.id))?.communitySlug).toBe("career");
    expect((await Community.findOne({ slug: "beginner-circle" }))?.published).toBe(false);
    const listed = await json(await listCommunities(authed("/api/app/v1/communities", "GET", old.token)));
    expect(listed.communities.map((c: { id: string }) => c.id)).not.toContain("beginner-circle");
  });

  it("lets anyone look around, but only paying members of that community post", async () => {
    const member = await person();
    const free = await person({ paid: false });
    const visitor = await person({ community: "spain" });
    const chat = await homeChat(member.token);

    // Commits are only for the Open Community now.
    expect((await say(chat, member.token, { kind: "commit", text: "Three mock interviews" })).status).toBe(400);
    expect((await say(chat, member.token, { text: "Three mock interviews" })).status).toBe(201);

    const read = await json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", free.token), byId(chat)));
    expect(read.messages.map((m: { text: string }) => m.text)).toEqual(["Three mock interviews"]);

    const freePost = await say(chat, free.token, { text: "hello" });
    expect(freePost.status).toBe(403);
    expect((await freePost.json()).message).toMatch(/Join the Growth Circle/);
    // Growth Circle members keep posting for 10 days after their month ends, then it closes.
    await Membership.updateOne({ userId: visitor.user._id }, { accessEndsAt: new Date(Date.now() - 9 * DAY) });
    expect((await say(chat, visitor.token, { text: "renewing soon" })).status).toBe(201);
    await Membership.updateOne({ userId: visitor.user._id }, { accessEndsAt: new Date(Date.now() - 11 * DAY) });
    expect((await say(chat, visitor.token, { text: "hello" })).status).toBe(403);

    const summary = await json(await getCommunity(authed("/api/app/v1/communities/growth", "GET", visitor.token), bySlug("growth")));
    expect(summary.commits).toBeNull();
    expect(summary.canPost).toBe(false);
  }, 20_000);

  it("lets free members post in an open community", async () => {
    const free = await person({ paid: false, community: "open" });
    const chat = await homeChat(free.token, "open");
    expect((await say(chat, free.token, { kind: "commit", text: "Finish my first CV draft" })).status).toBe(201);
    const listed = await json(await listCommunities(authed("/api/app/v1/communities", "GET", free.token)));
    expect(listed.communities.find((c: { id: string }) => c.id === "open")).toMatchObject({ access: "open", isMember: true });
    // Free members message anyone (everyone shares the Open Community), always as a request.
    const other = await person({ community: "open" });
    const dm = await json(await openDm(authed("/api/app/v1/conversations/dm", "POST", free.token, { userId: other.id })));
    expect(dm.conversation).toMatchObject({ status: "request" });
    const far = await person({ community: "spain" });
    const farDm = await json(await openDm(authed("/api/app/v1/conversations/dm", "POST", free.token, { userId: far.id })));
    expect(farDm.conversation).toMatchObject({ status: "request" });
  });

  it("counts unread messages until the chat is read, and cheers toggle", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await homeChat(ada.token, "open");
    const sent = await json(await say(chat, ada.token, { kind: "commit", text: "Ship my portfolio" }));
    const open = (l: { communities: { communityId: string; unread: number; commits: { recent: { id: string }[] } }[] }) => l.communities.find((c) => c.communityId === "open")!;

    let list = await json(await listConversations(authed("/api/app/v1/conversations", "GET", bola.token)));
    expect(open(list).unread).toBe(1);
    expect(open(list).commits.recent.map((p) => p.id)).toEqual([ada.id]);

    await markReadRoute(authed(`/api/app/v1/conversations/${chat}/read`, "POST", bola.token), byId(chat));
    list = await json(await listConversations(authed("/api/app/v1/conversations", "GET", bola.token)));
    expect(open(list).unread).toBe(0);

    const cheered = await json(await cheer(authed(`/api/app/v1/messages/${sent.message.id}/cheer`, "POST", bola.token, { cheered: true }), byId(sent.message.id)));
    expect(cheered).toEqual({ cheered: true, cheers: 1 });
    const undone = await json(await cheer(authed(`/api/app/v1/messages/${sent.message.id}/cheer`, "POST", bola.token, { cheered: false }), byId(sent.message.id)));
    expect(undone.cheers).toBe(0);
  });

  it("pushes every community message to its members, like WhatsApp, unless they muted it or chose mentions", async () => {
    const ada = await person();
    const bola = await person();
    const chidi = await person();
    const dayo = await person();
    const free = await person({ paid: false });
    const chat = await homeChat(ada.token);
    await chatSettings(authed(`/api/app/v1/conversations/${chat}/settings`, "PATCH", dayo.token, { notify: "mentions" }), byId(chat));
    pushMany.mockClear();

    await say(chat, ada.token, { text: `Thanks @${bola.user.username}!` });
    // Bola is mentioned: a push kept in the inbox.
    expect(push.mock.calls.map(([id]) => String(id))).toEqual([bola.id]);
    expect(push.mock.calls[0][1].title).toMatch(/mentioned you/);
    // Everyone else in the Growth Community gets an ordinary push; Dayo chose mentions only.
    const bulk = pushMany.mock.calls.flatMap(([list]) => list.map((p) => p.userId));
    expect(bulk).toContain(chidi.id);
    expect(bulk).not.toContain(dayo.id);
    expect(bulk).not.toContain(bola.id);
    expect(bulk).not.toContain(ada.id);
    expect(bulk).not.toContain(free.id);
  }, 20_000);
});

describe("replies and voice notes", () => {
  it("shows what a reply answers, and only within the same chat", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await homeChat(ada.token);
    const first = await json(await say(chat, ada.token, { text: "Who's sharing a CV today?" }));
    const reply = await json(await say(chat, bola.token, { text: "Me!", replyToId: first.message.id }));
    expect(reply.message.replyTo).toMatchObject({ id: first.message.id, text: "Who's sharing a CV today?" });
    expect(reply.message.replyTo.authorName).toContain(ada.user.firstName);

    const listed = await json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", ada.token), byId(chat)));
    expect(listed.messages.at(-1).replyTo).toMatchObject({ id: first.message.id });

    // Pointing at a message in another chat is ignored.
    const elsewhere = (await dmWith(ada.token, bola.id)).conversation.id;
    const stray = await json(await say(elsewhere, ada.token, { text: "Hi", replyToId: first.message.id }));
    expect(stray.message.replyTo).toBeNull();
  });

  it("accepts voice notes uploaded to the chat's folder, up to 5 minutes", async () => {
    const ada = await person();
    const chat = await homeChat(ada.token);
    const audio = (publicId: string, durationMs: number) => ({
      kind: "voice",
      audio: { publicId, url: `https://res.cloudinary.com/demo/video/upload/${publicId}`, durationMs },
    });
    const sent = await say(chat, ada.token, audio(`ourtalento/chat/${chat}/abc`, 12_000));
    expect(sent.status).toBe(201);
    expect((await json(sent)).message).toMatchObject({ kind: "voice", audio: { durationMs: 12_000 } });
    expect((await say(chat, ada.token, audio("ourtalento/chat/elsewhere/abc", 12_000))).status).toBe(400);
    expect((await say(chat, ada.token, audio(`ourtalento/chat/${chat}/long`, 6 * 60_000))).status).toBe(400);
  });
});

describe("sending, videos and stickers", () => {
  it("never makes a copy when the phone sends the same message again", async () => {
    const ada = await person();
    const chat = await homeChat(ada.token);
    const first = await json(await say(chat, ada.token, { text: "Hello", clientId: "m-abc123" }));
    const again = await json(await say(chat, ada.token, { text: "Hello", clientId: "m-abc123" }));
    expect(again.message.id).toBe(first.message.id);
    expect(first.message.clientId).toBe("m-abc123");
    expect(await Message.countDocuments({ conversationId: chat, text: "Hello" })).toBe(1);
    // Without a clientId every send is its own message.
    await say(chat, ada.token, { text: "Hello" });
    await say(chat, ada.token, { text: "Hello" });
    expect(await Message.countDocuments({ conversationId: chat, text: "Hello" })).toBe(3);
  });

  it("takes videos from the chat's folder, with a poster frame, up to 3 minutes", async () => {
    const ada = await person();
    const chat = await homeChat(ada.token);
    const video = (publicId: string, durationMs: number) => ({
      kind: "video",
      video: { publicId, url: `https://res.cloudinary.com/demo/video/upload/${publicId}.mp4`, width: 720, height: 1280, durationMs },
    });
    const sent = await say(chat, ada.token, video(`ourtalento/chat/${chat}/clip`, 20_000));
    expect(sent.status).toBe(201);
    const { message } = await json(sent);
    expect(message).toMatchObject({ kind: "video", video: { width: 720, height: 1280, durationMs: 20_000 } });
    expect(message.video.thumbnailUrl).toMatch(/\/video\/upload\/.*clip\.jpg$/);
    expect((await say(chat, ada.token, video("ourtalento/chat/elsewhere/clip", 20_000))).status).toBe(400);
    expect((await say(chat, ada.token, video(`ourtalento/chat/${chat}/long`, 10 * 60_000))).status).toBe(400);
  });

  it("sends stickers from published packs and their own, and saves only real stickers", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await homeChat(ada.token);
    const sheet = await json(await stickerSheet(authed("/api/app/v1/stickers", "GET", ada.token)));
    expect(sheet.packs[0]).toMatchObject({ name: "Ourtalento", isDefault: true });
    expect(sheet.packs[0].stickers).toHaveLength(20);
    const oya = sheet.packs[0].stickers[0];
    expect(oya.url).toMatch(/^https:\/\/.*\/stickers\/default\/.+\.webp$/);

    const sent = await json(await say(chat, ada.token, { kind: "sticker", sticker: { id: oya.id } }));
    expect(sent.message).toMatchObject({ kind: "sticker", sticker: { url: oya.url } });
    // A made-up sticker id is refused.
    expect((await say(chat, ada.token, { kind: "sticker", sticker: { id: String(ada.user._id) } })).status).toBe(400);

    // Bola saves the sticker Ada sent, then sends it as their own.
    const saved = await saveStickerRoute(authed("/api/app/v1/stickers/mine", "POST", bola.token, { url: oya.url }));
    expect(saved.status).toBe(201);
    const mine = (await json(saved)).sticker;
    expect((await json(await say(chat, bola.token, { kind: "sticker", sticker: { id: mine.id } }))).message.kind).toBe("sticker");
    // Saving it twice keeps one.
    await saveStickerRoute(authed("/api/app/v1/stickers/mine", "POST", bola.token, { url: oya.url }));
    expect((await json(await stickerSheet(authed("/api/app/v1/stickers", "GET", bola.token)))).mine).toHaveLength(1);
    // Ada can't send Bola's own sticker.
    expect((await say(chat, ada.token, { kind: "sticker", sticker: { id: mine.id } })).status).toBe(400);
    // Any other picture can't be saved as a sticker…
    expect((await saveStickerRoute(authed("/api/app/v1/stickers/mine", "POST", bola.token, { url: "https://evil.example.com/x.png" }))).status).toBe(400);
    // …unless it's a photo they uploaded to their own sticker folder.
    const ownId = `ourtalento/stickers/users/${bola.id}/selfie`;
    const own = { url: `https://res.cloudinary.com/demo/image/upload/c_fill,w_512,h_512/${ownId}`, publicId: ownId };
    expect((await saveStickerRoute(authed("/api/app/v1/stickers/mine", "POST", bola.token, own))).status).toBe(201);
    const othersFolder = { ...own, publicId: `ourtalento/stickers/users/${ada.id}/selfie`, url: own.url.replace(bola.id, ada.id) };
    expect((await saveStickerRoute(authed("/api/app/v1/stickers/mine", "POST", bola.token, othersFolder))).status).toBe(400);

    // Removing is only for your own.
    expect((await removeStickerRoute(authed(`/api/app/v1/stickers/mine/${mine.id}`, "DELETE", ada.token), byId(mine.id))).status).toBe(404);
    expect((await removeStickerRoute(authed(`/api/app/v1/stickers/mine/${mine.id}`, "DELETE", bola.token), byId(mine.id))).status).toBe(204);
  });

  it("keeps new packs hidden until they have stickers and are published", async () => {
    const ada = await person();
    await createStickerPack({ name: "Christmas" });
    let packs = await listStickerPacks();
    const xmas = packs.find((p) => p.name === "Christmas")!;
    expect(xmas.published).toBe(false);
    await expect(updateStickerPack(xmas.id, { published: true })).rejects.toThrow("Add at least one sticker");
    await updateStickerPack(xmas.id, { addSticker: { url: "https://cdn.example.com/tree.webp", label: "Tree", tags: "christmas, 🎄" } });
    await updateStickerPack(xmas.id, { published: true });
    const sheet = await json(await stickerSheet(authed("/api/app/v1/stickers", "GET", ada.token)));
    expect(sheet.packs.map((p: { name: string }) => p.name)).toEqual(["Ourtalento", "Christmas"]);
    packs = await listStickerPacks();
    await expect(deleteStickerPack(packs.find((p) => p.isDefault)!.id)).rejects.toThrow("can be hidden but not deleted");
    await deleteStickerPack(xmas.id);
    expect((await listStickerPacks()).map((p) => p.name)).toEqual(["Ourtalento"]);
  });

  it("lets each person pin a chat to the top of their own list", async () => {
    const ada = await person();
    const bola = await person();
    const dm = (await dmWith(ada.token, bola.id)).conversation.id;
    await say(dm, ada.token, { text: "Hi Bola" });
    const res = await chatSettings(authed(`/api/app/v1/conversations/${dm}/settings`, "PATCH", ada.token, { pinned: true }), byId(dm));
    expect(res.status).toBe(200);
    const inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    const all = [...(inbox.conversations ?? []), ...(inbox.dms ?? []), ...(inbox.chats ?? [])];
    expect(all.find((c: { id: string }) => c.id === dm)?.pinnedByMe).toBe(true);
    const theirs = await json(await listConversations(authed("/api/app/v1/conversations", "GET", bola.token)));
    const theirAll = [...(theirs.conversations ?? []), ...(theirs.dms ?? []), ...(theirs.chats ?? []), ...(theirs.requests ?? [])];
    expect(theirAll.find((c: { id: string }) => c.id === dm)?.pinnedByMe ?? false).toBe(false);
  });

  it("shows whether the other person in a direct message is online, or when they were last seen", async () => {
    const ada = await person();
    const bola = await person();
    const dm = (await dmWith(ada.token, bola.id)).conversation.id;
    await say(dm, ada.token, { text: "Hi Bola" });
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    await User.updateOne({ _id: bola.id }, { $set: { lastSeenAt: hourAgo } });

    let inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    const row = inbox.dms.find((c: { id: string }) => c.id === dm);
    expect(row.presence).toEqual({ online: false, lastSeenAt: hourAgo.toISOString() });
    // Group chats carry no presence.
    expect(inbox.communities.every((c: { presence: unknown }) => c.presence === null)).toBe(true);

    // Bola opens the app, so Ada now sees them online.
    await listConversations(authed("/api/app/v1/conversations", "GET", bola.token));
    inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    expect(inbox.dms.find((c: { id: string }) => c.id === dm).presence.online).toBe(true);

    // A suspended person shows neither.
    await User.updateOne({ _id: bola.id }, { $set: { suspendedAt: new Date() } });
    const header = await json(await openDm(authed("/api/app/v1/conversations/dm", "POST", ada.token, { userId: bola.id })));
    expect(header.conversation.presence).toEqual({ online: false, lastSeenAt: null });
    }, 30_000);
});

describe("direct messages and requests", () => {
  it("opens straight away inside a community, and as a request outside it", async () => {
    const ada = await person();
    const bola = await person();
    const stranger = await person({ community: "spain" });

    const friendly = await dmWith(ada.token, bola.id);
    expect(friendly.conversation.status).toBe("active");
    expect((await dmWith(bola.token, ada.id)).conversation.id).toBe(friendly.conversation.id);

    const cold = await dmWith(stranger.token, ada.id);
    expect(cold.conversation.status).toBe("request");
    const chat = cold.conversation.id;
    await say(chat, stranger.token, { text: "Hi! Can we practise interviews?" });
    expect(push.mock.calls.at(-1)?.[1].title).toMatch(/wants to message you/);

    // Ada can read it but must accept before replying.
    expect((await say(chat, ada.token, { text: "Sure" })).status).toBe(403);
    const inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    expect(inbox.requests.map((c: { id: string }) => c.id)).toEqual([chat]);

    // The sender can send three messages while waiting, then has to wait.
    await say(chat, stranger.token, { text: "Two" });
    await say(chat, stranger.token, { text: "Three" });
    expect((await say(chat, stranger.token, { text: "Four" })).status).toBe(403);

    await accept(authed(`/api/app/v1/conversations/${chat}/accept`, "POST", ada.token), byId(chat));
    expect((await say(chat, ada.token, { text: "Sure" })).status).toBe(201);
    expect((await say(chat, stranger.token, { text: "Great" })).status).toBe(201);
  });

  it("keeps a declined request looking pending to the sender, with no more pushes", async () => {
    const ada = await person();
    const stranger = await person({ community: "spain" });
    const chat = (await dmWith(stranger.token, ada.id)).conversation.id;
    await say(chat, stranger.token, { text: "Hello" });
    await decline(authed(`/api/app/v1/conversations/${chat}/decline`, "POST", ada.token), byId(chat));
    push.mockClear();

    const theirs = await json(await listConversations(authed("/api/app/v1/conversations", "GET", stranger.token)));
    expect(theirs.dms[0]).toMatchObject({ id: chat, status: "request", requestedByMe: true });
    const mine = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    expect(mine.requests).toHaveLength(0);

    expect((await say(chat, stranger.token, { text: "Hello again" })).status).toBe(201);
    expect(push).not.toHaveBeenCalled();
  });

  it("respects privacy settings, blocks and membership", async () => {
    const ada = await person({ messagePrivacy: "nobody" });
    const bola = await person();
    const free = await person({ paid: false });
    const elsewhere = await person({ community: "spain" });

    const closed = await openDm(authed("/api/app/v1/conversations/dm", "POST", bola.token, { userId: ada.id }));
    expect(closed.status).toBe(403);
    // Free members can message anyone as a request (everyone shares the Open Community)...
    const outside = await openDm(authed("/api/app/v1/conversations/dm", "POST", free.token, { userId: elsewhere.id }));
    expect(outside.status).toBe(200);
    expect((await outside.json()).data.conversation).toMatchObject({ status: "request" });
    // ...including someone in their own community.
    const asked = await json(await openDm(authed("/api/app/v1/conversations/dm", "POST", free.token, { userId: bola.id })));
    expect(asked.conversation).toMatchObject({ status: "request" });
    await say(asked.conversation.id, free.token, { text: "Hi Bola, can we talk about CVs?" });
    const bolaInbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", bola.token)));
    expect(bolaInbox.requests.map((r: { id: string }) => r.id)).toContain(asked.conversation.id);

    // A free member can still message the team.
    const coach = await lead();
    expect((await openDm(authed("/api/app/v1/conversations/dm", "POST", free.token, { userId: String(coach._id) }))).status).toBe(200);

    const chat = asked.conversation.id;
    await accept(authed(`/api/app/v1/conversations/${chat}/accept`, "POST", bola.token), byId(chat));
    await say(chat, bola.token, { text: "Welcome!" });
    // Once accepted, the free member can keep chatting.
    expect((await say(chat, free.token, { text: "Thanks!" })).status).toBe(201);
    await block(authed(`/api/app/v1/blocks/${bola.id}`, "PUT", free.token), byId(bola.id));
    const blocked = await say(chat, bola.token, { text: "Hey" });
    expect(blocked.status).toBe(403);
    expect((await blocked.json()).message).toMatch(/can’t message/);
    const search = await json(await searchPeople(authed(`/api/app/v1/people?q=${bola.user.firstName}`, "GET", free.token)));
    expect(search.people).toHaveLength(0);
  });

  it("lists and searches only a community's own members", async () => {
    const ada = await person({ firstName: "Adaeze" });
    const bola = await person({ firstName: "Bolanle" });
    const boris = await person({ firstName: "Boris", community: "spain", paid: false });
    const slug = { params: Promise.resolve({ slug: "growth" }) };
    await homeChat(ada.token);

    const all = await json(await communityMembers(authed("/api/app/v1/communities/growth/members", "GET", ada.token), slug));
    const ids = all.people.map((p: { id: string }) => p.id);
    expect(ids).toContain(bola.id);
    expect(ids).not.toContain(ada.id);
    // The Growth Community is everyone in the Growth Circle.
    expect(ids).not.toContain(boris.id);

    const found = await json(await communityMembers(authed("/api/app/v1/communities/growth/members?q=Bo", "GET", ada.token), slug));
    expect(found.people.map((p: { firstName: string }) => p.firstName)).toEqual(["Bolanle"]);
  });

  it("hides group messages from people you blocked", async () => {
    const ada = await person();
    const bola = await person();
    const chat = await homeChat(ada.token);
    await say(chat, bola.token, { text: "From Bola" });
    await say(chat, ada.token, { text: "From Ada" });
    await block(authed(`/api/app/v1/blocks/${bola.id}`, "PUT", ada.token), byId(bola.id));
    const seen = await json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", ada.token), byId(chat)));
    expect(seen.messages.map((m: { text: string }) => m.text)).toEqual(["From Ada"]);
  });

  it("doesn't push a chat the person muted", async () => {
    const ada = await person();
    const bola = await person();
    const chat = (await dmWith(ada.token, bola.id)).conversation.id;
    await chatSettings(authed(`/api/app/v1/conversations/${chat}/settings`, "PATCH", bola.token, { muteHours: 8 }), byId(chat));
    await say(chat, ada.token, { text: "Hi" });
    expect(push).not.toHaveBeenCalled();
  });

  it("never shows a private chat to outsiders", async () => {
    const ada = await person();
    const bola = await person();
    const outsider = await person();
    const chat = (await dmWith(ada.token, bola.id)).conversation.id;
    const response = await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", outsider.token), byId(chat));
    expect(response.status).toBe(404);
  });
});

describe("moderation", () => {
  it("lets authors and community moderators remove messages, but not other members", async () => {
    const ada = await person();
    const bola = await person();
    const mod = await person();
    const chat = await homeChat(ada.token);
    await Community.updateOne({ slug: "growth" }, { $set: { moderatorIds: [mod.user._id] } });
    const sent = await json(await say(chat, ada.token, { text: "Buy my course!!!" }));
    const id = sent.message.id;

    expect((await deleteMessage(authed(`/api/app/v1/messages/${id}`, "DELETE", bola.token), byId(id))).status).toBe(403);
    expect((await deleteMessage(authed(`/api/app/v1/messages/${id}`, "DELETE", mod.token), byId(id))).status).toBe(200);
    const after = await json(await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", bola.token), byId(chat)));
    expect(after.messages[0]).toMatchObject({ deleted: true, text: "" });
  });

  it("turns a report into a removal from the community", async () => {
    const ada = await person();
    const spammer = await person();
    const chat = await homeChat(ada.token);
    const sent = await json(await say(chat, spammer.token, { text: "Spam" }));

    const filed = await report(
      authed("/api/app/v1/reports", "POST", ada.token, { targetType: "message", targetId: sent.message.id, reason: "spam", block: true })
    );
    expect(await json(filed)).toEqual({ reported: true, blocked: true });
    const open = await Report.findOne({ status: "open" });

    const coach = await lead();
    await resolveReport(coach, String(open!._id), "ban", "");
    expect((await User.findById(spammer.id))?.communitySlug).toBeNull();
    expect((await Report.findById(open!._id))?.status).toBe("resolved");
    // Removed members can't read the community any more.
    const banned = await listMessages(authed(`/api/app/v1/conversations/${chat}/messages`, "GET", spammer.token), byId(chat));
    expect(banned.status).toBe(404);
    expect((await joinCommunity(authed("/api/app/v1/communities/growth/join", "POST", spammer.token), bySlug("growth"))).status).toBe(403);
  });

  it("lets only the lead coach or admins make pods, whose members chat and get a push", async () => {
    const ada = await person();
    const bola = await person();
    const outsider = await person();
    const coach = await lead();
    const plainCoach = await User.create({ firstName: "Tolu", lastName: "Coach", email: "tolu@example.com", passwordHash: "x", phone: "0", role: "coach" });

    await expect(createPod(plainCoach, { name: "Pod 8", members: `${ada.user.email}, ${bola.user.email}` })).rejects.toThrow(/Only admins/);
    await expect(createPod(coach, { name: "Pod 8", members: `${ada.user.email}, nobody@example.com` })).rejects.toThrow(/No account for nobody@example.com/);

    const pod = await createPod(coach, { name: "Pod 8", checkIn: "Sunday 7pm", members: `${ada.user.email}\n${bola.user.email}` });
    expect(push).toHaveBeenCalledTimes(2);
    const id = String(pod._id);
    // Weekly commits only go in the Open and Growth communities, not pods.
    expect((await say(id, ada.token, { kind: "commit", text: "Finish CV" })).status).toBe(400);
    expect((await say(id, ada.token, { text: "Finish CV this week" })).status).toBe(201);
    expect((await listMessages(authed(`/api/app/v1/conversations/${id}/messages`, "GET", outsider.token), byId(id))).status).toBe(404);

    const list = await json(await listConversations(authed("/api/app/v1/conversations", "GET", bola.token)));
    expect(list.pods[0]).toMatchObject({ title: "Pod 8", subtitle: "2 members · Sunday 7pm", unread: 1 });
    // Pod members can message each other directly, even across communities.
    await User.updateOne({ _id: bola.id }, { $set: { communitySlug: "spain" } });
    expect((await dmWith(ada.token, bola.id)).conversation.status).toBe("active");
  });
});

describe("profiles and handles", () => {
  it("saves a unique username and checks availability", async () => {
    const ada = await person();
    const bola = await person();
    const taken = await patchMe(authed("/api/app/v1/me", "PATCH", bola.token, { username: `@${ada.user.username}` }));
    expect(taken.status).toBe(409);

    const saved = await json(await patchMe(authed("/api/app/v1/me", "PATCH", bola.token, { username: "@Bola.Builds", city: "Lagos", messagePrivacy: "everyone" })));
    expect(saved.user).toMatchObject({ username: "bola.builds", city: "Lagos", messagePrivacy: "everyone", communityId: "growth" });

    const check = (handle: string) =>
      usernameCheck(authed(`/api/app/v1/usernames/${handle}`, "GET", ada.token), { params: Promise.resolve({ handle }) }).then(json);
    expect(await check("bola.builds")).toEqual({ available: false });
    expect(await check("admin")).toEqual({ available: false });
    expect(await check("fresh_name")).toEqual({ available: true });
    expect((await check("ab")).available).toBe(false);
  });

  it("keeps the Face ID choice with the account", async () => {
    const ada = await person();
    const off = await json(await patchMe(authed("/api/app/v1/me", "PATCH", ada.token, { city: "Lagos" })));
    expect(off.user.biometricUnlock).toBe(false);
    const on = await json(await patchMe(authed("/api/app/v1/me", "PATCH", ada.token, { biometricUnlock: true })));
    expect(on.user.biometricUnlock).toBe(true);
    const bad = await patchMe(authed("/api/app/v1/me", "PATCH", ada.token, { biometricUnlock: "yes" }));
    expect(bad.status).toBe(400);
  });

  it("shows a member's profile with this week's commit", async () => {
    const ada = await person({ about: "Designer in the making", city: "Lagos" });
    const bola = await person();
    const chat = await homeChat(ada.token, "open");
    await say(chat, ada.token, { kind: "commit", text: "Three mock interviews" });
    const profile = await json(await getPerson(authed(`/api/app/v1/people/${ada.id}`, "GET", bola.token), byId(ada.id)));
    expect(profile.person).toMatchObject({
      name: `${ada.user.firstName} Test`,
      handle: `@${ada.user.username}`,
      city: "Lagos",
      bio: "Designer in the making",
      community: { id: "growth", name: "Growth Community" },
      commit: { text: "Three mock interviews", cheers: 0, cheeredByMe: false },
      blockedByMe: false,
      conversationId: null,
    });
  });

  it("answers 503 for realtime when Ably isn't set up", async () => {
    const ada = await person();
    expect((await realtimeToken(authed("/api/app/v1/realtime/token", "POST", ada.token))).status).toBe(503);
  });
});

describe("community cards", () => {
  it("puts Growth first and shows friends in each community, or who posted lately", async () => {
    const ada = await person({ community: "career" });
    const tobi = await person({ community: "career", paid: false, firstName: "Tobi" });
    const kemi = await person({ community: "business", firstName: "Kemi" });

    let inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    expect(inbox.communities.map((c: { communityId: string }) => c.communityId)).toEqual(["growth", "career", "open"]);
    expect(inbox.communities[1].faces.people).toEqual([]);

    // People in the same community can chat straight away, which makes them friends.
    await dmWith(ada.token, tobi.id);
    await say(await homeChat(kemi.token), kemi.token, { text: "Monday commit: ship it" });

    inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    const [growth, career, open] = inbox.communities;
    expect(career.faces).toMatchObject({ kind: "friends", count: 1, people: [expect.objectContaining({ firstName: "Tobi" })] });
    expect(open.faces).toMatchObject({ kind: "friends", count: 1 });
    // Tobi isn't a Growth Circle member, so Growth shows who posted there lately instead.
    expect(growth.faces).toMatchObject({ kind: "active", people: [expect.objectContaining({ firstName: "Kemi" })] });
    expect(growth.lastAuthor).toBe("Kemi");

    // Blocking someone takes them off the cards.
    await block(authed(`/api/app/v1/blocks/${tobi.id}`, "PUT", ada.token), byId(tobi.id));
    inbox = await json(await listConversations(authed("/api/app/v1/conversations", "GET", ada.token)));
    expect(inbox.communities[1].faces.people).toEqual([]);
  });
});
