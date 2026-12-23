import { POST as joinCommunity } from "../../src/app/api/app/v1/communities/[slug]/join/route";
import { POST as leaveCommunity } from "../../src/app/api/app/v1/communities/[slug]/leave/route";
import { PATCH as updateMe } from "../../src/app/api/app/v1/me/route";
import { GET as appReplies } from "../../src/app/api/app/v1/staff/support/replies/route";
import { GET as listReplies, POST as addReply } from "../../src/app/api/coach/support/replies/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendPushToUser } from "../../src/lib/app-push";
import { confirmBooking } from "../../src/lib/booking-confirmations";
import { bunnyFileLink, presignStoragePut } from "../../src/lib/bunny-large";
import { isLibraryFileId } from "../../src/lib/catalogue/library";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { sendBookingConfirmedEmail } from "../../src/lib/mailer";
import { nextPopupFor } from "../../src/lib/popups";
import { getCurrentUserDocument } from "../../src/lib/server-auth";
import { setupAnswerRows } from "../../src/lib/setup-answers";
import { morningMessage, sendEveningNudges, sendMorningNudges, slipMessage } from "../../src/lib/task-nudges";
import { Membership } from "../../src/models/Membership";
import { Popup, PopupSeen } from "../../src/models/Popup";
import { Task } from "../../src/models/Task";
import { Goal } from "../../src/models/Goal";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/server-auth", () => ({ getCurrentUserDocument: jest.fn(), requireAuthenticatedUser: jest.fn() }));
jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));
jest.mock("../../src/lib/mailer", () => ({ sendBookingConfirmedEmail: jest.fn().mockResolvedValue(undefined) }));
jest.setTimeout(30_000);

const DAY = 86_400_000;
const push = jest.mocked(sendPushToUser);
const email = jest.mocked(sendBookingConfirmedEmail);
const currentUser = jest.mocked(getCurrentUserDocument);
const json = async (r: Response) => (await r.json()).data;
const bySlug = (slug: string) => ({ params: Promise.resolve({ slug }) });
const app = (url: string, token: string, method = "GET", body?: unknown) =>
  new Request(`http://localhost${url}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

let count = 0;
async function member({ paid = false, ...extra }: Record<string, unknown> = {}) {
  count += 1;
  const user = await createStudent({ emailVerified: true, firstName: `Craig${count}`, username: `craig${count}x`, ...extra });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  return { user, id: String(user._id), token: (await issueAppTokens(user.toObject())).accessToken };
}
async function staff(role: string) {
  count += 1;
  const user = await User.create({ role, firstName: role, lastName: "T", email: `${role}${count}@example.com`, passwordHash: "x", emailVerified: true, coachActive: true });
  return { user, token: (await issueAppTokens(user.toObject())).accessToken };
}
const goals = new Map<string, unknown>();
async function task(userId: unknown, day: string, done: boolean, title = "Post on LinkedIn") {
  const key = String(userId);
  if (!goals.has(key)) goals.set(key, (await Goal.create({ userId, title: "Grow my brand" }))._id);
  return Task.create({ userId, goalId: goals.get(key), day, title, done });
}

beforeEach(async () => {
  await resetDatabase();
  goals.clear();
  jest.clearAllMocks();
});
afterAll(disconnectDatabase);

describe("task nudges", () => {
  const today = "2026-12-23";

  it("says tasks from yesterday are delayed, and names the first task of today", () => {
    expect(morningMessage("Craig", [], 0)).toBeNull();
    expect(morningMessage("Craig", [{ title: "Record a reel", day: today, done: false, startTime: "09:00" } as never], 2)).toMatchObject({
      title: "2 tasks from yesterday are delayed",
    });
    expect(morningMessage("Craig", [{ title: "Record a reel", day: today, done: false } as never], 0)?.body).toMatch(/First up: Record a reel/);
  });

  it("checks in when someone consistent falls off, and encourages someone who's gone quiet", () => {
    const week = (from: number, done: boolean[]) => done.map((d, i) => ({ title: "t", day: addDays(today, from + i), done: d }) as never);
    const slipping = [...week(-14, [true, true, true, true]), ...week(-7, [false, false, false, true])];
    expect(slipMessage("Craig", slipping, today)).toMatchObject({ kind: "slipping", title: "Hi Craig, is everything okay?" });
    expect(slipMessage("Craig", slipping, today)?.body).toMatch(/consistent until last week.*You can do this/);
    expect(slipMessage("Craig", week(-3, [false, false, false]), today)).toMatchObject({ kind: "quiet" });
    expect(slipMessage("Craig", week(-3, [true, false, true]), today)).toBeNull();
  });

  it("sends each member one morning push a day, respects their switches, and skips staff", async () => {
    const now = new Date();
    const day = lagosDay(now);
    const craig = await member();
    const muted = await member({ reminderPrefs: { morning: false, evening: false, streak: true } });
    const coach = await staff("coach");
    for (const p of [craig.user._id, muted.user._id, coach.user._id]) await task(p, day, false);

    expect(await sendMorningNudges(now)).toEqual({ morningPlans: 1, checkIns: 0 });
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toEqual(craig.user._id);
    expect(await sendMorningNudges(now)).toEqual({ morningPlans: 0, checkIns: 0 });

    expect(await sendEveningNudges(now)).toEqual({ eveningNudges: 1 });
    expect(push.mock.calls.at(-1)?.[1]).toMatchObject({ title: "1 task left today" });
    expect(await sendEveningNudges(now)).toEqual({ eveningNudges: 0 });
  });

  it("sends the slipping check-in instead of the plan, at most once a week", async () => {
    const now = new Date();
    const day = lagosDay(now);
    const craig = await member();
    for (let i = 14; i >= 8; i -= 1) await task(craig.user._id, addDays(day, -i), true);
    for (let i = 7; i >= 1; i -= 1) await task(craig.user._id, addDays(day, -i), false);
    await task(craig.user._id, day, false);

    expect(await sendMorningNudges(now)).toEqual({ morningPlans: 0, checkIns: 1 });
    expect(push.mock.calls[0][1]).toMatchObject({ title: `Hi ${craig.user.firstName}, is everything okay?` });
    // Tomorrow: no second check-in, the normal plan instead.
    expect(await sendMorningNudges(new Date(now.getTime() + DAY))).toMatchObject({ checkIns: 0 });
  });
});

describe("pop-ups that come back", () => {
  it("shows a once-only pop-up once, and a repeating one again after its gap", async () => {
    const craig = await member();
    const once = await Popup.create({ title: "Welcome", active: true });
    const weekly = await Popup.create({ title: "Weekly tip", active: true, repeatDays: 7, createdAt: new Date(Date.now() - 1000) });
    const viewer = { ...craig.user.toObject(), _id: craig.user._id } as never;

    await PopupSeen.create({ userId: craig.user._id, popupId: once._id, seenAt: new Date() });
    await PopupSeen.create({ userId: craig.user._id, popupId: weekly._id, seenAt: new Date(Date.now() - 3 * DAY) });
    expect(await nextPopupFor(viewer)).toBeNull();
    expect(await nextPopupFor(viewer, new Date(Date.now() + 5 * DAY))).toMatchObject({ id: String(weekly._id) });
    expect(await nextPopupFor(viewer, new Date(Date.now() + 365 * DAY))).toMatchObject({ id: String(weekly._id) });
  });
});

describe("saved support replies", () => {
  it("lets support and admins use and add replies, and keeps members and coaches out", async () => {
    const agent = await staff("support");
    const coach = await staff("coach");
    const craig = await member();

    currentUser.mockResolvedValue(agent.user as never);
    const listed = await json(await listReplies());
    expect(listed.replies.map((r: { title: string }) => r.title)).toContain("Reset password");
    const made = await addReply(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ title: "Refunds", body: "We refund within 7 days." }) }));
    expect(made.status).toBe(201);

    currentUser.mockResolvedValue(coach.user as never);
    expect((await listReplies()).status).toBe(403);

    expect((await appReplies(app("/api/app/v1/staff/support/replies", agent.token))).status).toBe(200);
    expect((await appReplies(app("/api/app/v1/staff/support/replies", craig.token))).status).toBe(403);
  });
});

describe("more communities", () => {
  it("lets members join more than one community, keeps Growth paid, and leaving the main one promotes the next", async () => {
    const craig = await member({ communitySlug: "career" });
    expect((await joinCommunity(app("/x", craig.token, "POST"), bySlug("personal-brand"))).status).toBe(200);
    expect((await joinCommunity(app("/x", craig.token, "POST"), bySlug("business"))).status).toBe(200);
    let saved = await User.findById(craig.id).lean<{ communitySlug?: string; extraCommunities?: string[]; setupAnswers?: unknown }>();
    expect(saved?.communitySlug).toBe("career");
    expect(saved?.extraCommunities).toEqual(["personal-brand", "business"]);

    const growth = await joinCommunity(app("/x", craig.token, "POST"), bySlug("growth"));
    expect(growth.status).toBe(402);

    expect((await leaveCommunity(app("/x", craig.token, "POST"), bySlug("career"))).status).toBe(200);
    saved = await User.findById(craig.id).lean<{ communitySlug?: string; extraCommunities?: string[]; setupAnswers?: unknown }>();
    expect(saved?.communitySlug).toBe("personal-brand");
    expect(saved?.extraCommunities).toEqual(["business"]);
  });
});

describe("setup answers and reminders", () => {
  it("saves age and daily time from setup, and shows them to the team", async () => {
    const craig = await member();
    expect((await updateMe(app("/api/app/v1/me", craig.token, "PATCH", { ageRange: "22-25", dailyMinutes: "30" }))).status).toBe(200);
    expect((await updateMe(app("/api/app/v1/me", craig.token, "PATCH", { ageRange: "99" }))).status).toBe(400);
    const saved = await User.findById(craig.id).lean<{ communitySlug?: string; extraCommunities?: string[]; setupAnswers?: unknown }>();
    expect(saved?.setupAnswers).toMatchObject({ ageRange: "22-25", dailyMinutes: "30" });

    const goal = await Goal.create({ userId: craig.user._id, title: "Land a product job", focus: "career" });
    const rows = setupAnswerRows(saved as never, goal.toObject() as never);
    expect(rows).toEqual(expect.arrayContaining([["Age", "22-25"], ["Time each day", "30 min"], ["First goal", "Land a product job"]]));
  });

  it("saves which reminders a member wants", async () => {
    const craig = await member();
    const res = await updateMe(app("/api/app/v1/me", craig.token, "PATCH", { reminders: { morning: false, evening: true, streak: true } }));
    expect(res.status).toBe(200);
    expect((await json(res)).user.reminders).toEqual({ morning: false, evening: true, streak: true });
    expect((await updateMe(app("/api/app/v1/me", craig.token, "PATCH", { reminders: { morning: "no" } }))).status).toBe(400);
  });
});

describe("booking confirmations", () => {
  it("emails and pushes the member, and never throws when sending fails", async () => {
    const craig = await member();
    await confirmBooking({ userId: craig.user._id, callName: "free call", withName: "Ada", startsAt: new Date("2026-12-24T10:00:00Z") });
    expect(email).toHaveBeenCalledWith(expect.objectContaining({ email: craig.user.email, firstName: craig.user.firstName, callName: "free call" }));
    expect(push.mock.calls[0][1]).toMatchObject({ title: "Booking confirmed", data: { url: "/sessions" } });

    email.mockImplementationOnce(() => {
      throw new Error("SMTP down");
    });
    await expect(confirmBooking({ userId: craig.user._id, callName: "call", startsAt: new Date(), moved: true })).resolves.toBeUndefined();
    expect(push.mock.calls.at(-1)?.[1]).toMatchObject({ title: "Your call has moved" });
  });
});

describe("Bunny files", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it("accepts only real upload ids", () => {
    expect(isLibraryFileId("ourtalento/library/abc")).toBe(true);
    expect(isLibraryFileId("bunnystream:0f8fad5b-d9cb-469f-a165-70867728950e")).toBe(true);
    expect(isLibraryFileId("bunny:library/2026/12/ab12-book.pdf")).toBe(true);
    expect(isLibraryFileId("bunny:../secrets")).toBe(false);
    expect(isLibraryFileId("https://evil.example/x.pdf")).toBe(false);
  });

  it("links Stream videos to their playlist, and signs paid files when a token key is set", () => {
    process.env.BUNNY_STREAM_CDN_HOST = "vz-123.b-cdn.net";
    process.env.NEXT_PUBLIC_BUNNY_CDN_BASE_URL = "https://pics.b-cdn.net";
    expect(bunnyFileLink("bunnystream:0f8fad5b-d9cb-469f-a165-70867728950e")).toBe(
      "https://vz-123.b-cdn.net/0f8fad5b-d9cb-469f-a165-70867728950e/playlist.m3u8"
    );
    expect(bunnyFileLink("bunny:library/a/book.pdf")).toBe("https://pics.b-cdn.net/library/a/book.pdf");

    process.env.BUNNY_PRIVATE_CDN_BASE_URL = "https://files.b-cdn.net";
    process.env.BUNNY_CDN_TOKEN_KEY = "secret";
    const signed = bunnyFileLink("bunny:library/a/book.pdf", new Date("2026-12-23T00:00:00Z"));
    expect(signed).toMatch(/^https:\/\/files\.b-cdn\.net\/library\/a\/book\.pdf\?token=HS256-[A-Za-z0-9_-]+&expires=1797987600$/);
    expect(bunnyFileLink("ourtalento/library/x")).toBeNull();
  });

  it("makes a pre-signed upload link for Bunny Storage", () => {
    process.env.BUNNY_S3_REGION = "de";
    process.env.BUNNY_STORAGE_ZONE_NAME = "ourtalento";
    process.env.BUNNY_STORAGE_ACCESS_KEY = "pw";
    const url = new URL(presignStoragePut("library/2026/12/ab-book.pdf", new Date("2026-12-23T00:00:00Z")));
    expect(url.host).toBe("de-s3.storage.bunnycdn.com");
    expect(url.pathname).toBe("/ourtalento/library/2026/12/ab-book.pdf");
    expect(url.searchParams.get("X-Amz-Credential")).toBe("ourtalento/20261223/de/s3/aws4_request");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });
});
