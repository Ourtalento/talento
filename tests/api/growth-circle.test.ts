import { createHmac } from "crypto";
import { after } from "next/server";
import { DELETE as deleteComment } from "../../src/app/api/circle/comments/[id]/route";
import { POST as createEvent } from "../../src/app/api/circle/events/route";
import { POST as rsvp } from "../../src/app/api/circle/events/[id]/rsvp/route";
import { GET as listPosts, POST as createPost } from "../../src/app/api/circle/posts/route";
import { DELETE as deletePost, PATCH as pinPost } from "../../src/app/api/circle/posts/[id]/route";
import { POST as addComment } from "../../src/app/api/circle/posts/[id]/comments/route";
import { POST as like } from "../../src/app/api/circle/posts/[id]/like/route";
import { PATCH as patchEngagement } from "../../src/app/api/coach/engagements/[id]/route";
import { POST as checkout } from "../../src/app/api/offers/checkout/route";
import { POST as verifyOffer } from "../../src/app/api/offers/verify/route";
import { getSession } from "../../src/lib/session";
import { POST as paystackWebhook } from "../../src/app/api/paystack/webhook/route";
import { addMonths, getCircleAccess, isLapsed } from "../../src/lib/circle";
import { runConsultingReminders } from "../../src/lib/consulting-emails";
import { sendCircleRenewalReminderEmail, sendCircleWelcomeEmail } from "../../src/lib/mailer";
import { initializePaystackPayment, verifyPaystackPayment } from "../../src/lib/paystack";
import { getCurrentUserDocument, requireAuthenticatedUser } from "../../src/lib/server-auth";
import { CirclePost } from "../../src/models/CirclePost";
import { Engagement } from "../../src/models/Engagement";
import { Membership } from "../../src/models/Membership";
import { Order } from "../../src/models/Order";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: jest.fn() }));
jest.mock("../../src/lib/session", () => ({
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
  getSession: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../src/lib/server-auth", () => ({
  getCurrentUserDocument: jest.fn(),
  requireAuthenticatedUser: jest.fn(),
}));
jest.mock("../../src/lib/mailer", () => ({
  sendOfferPaymentEmail: jest.fn().mockResolvedValue(undefined),
  sendCircleWelcomeEmail: jest.fn().mockResolvedValue(undefined),
  sendCircleRenewalReminderEmail: jest.fn().mockResolvedValue(undefined),
  sendAuditCompletedEmail: jest.fn().mockResolvedValue(undefined),
  sendAuditCreditExpiringEmail: jest.fn().mockResolvedValue(undefined),
  sendCheckInReplyEmail: jest.fn().mockResolvedValue(undefined),
  sendDeliverableAddedEmail: jest.fn().mockResolvedValue(undefined),
  sendInstalmentReminderEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  initializePaystackPayment: jest.fn(),
  verifyPaystackPayment: jest.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;
const afterMock = jest.mocked(after);
const params = <T extends Record<string, string>>(value: T) => ({ params: Promise.resolve(value) });

function signInAs(user: unknown) {
  jest.mocked(getCurrentUserDocument).mockResolvedValue(user as never);
  jest.mocked(requireAuthenticatedUser).mockResolvedValue(user as never);
  const doc = user as { _id: unknown; role: string };
  jest.mocked(getSession).mockResolvedValue({ userId: String(doc._id), role: doc.role } as never);
}

async function runDeferred() {
  for (const [task] of afterMock.mock.calls) if (typeof task === "function") await task();
  afterMock.mockClear();
}

function signedPaystack(data: unknown) {
  const body = JSON.stringify({ event: "charge.success", data });
  const signature = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!).update(body).digest("hex");
  return new Request("http://localhost/api/paystack/webhook", { method: "POST", headers: { "x-paystack-signature": signature }, body });
}

function successfulTransaction(order: { reference: string; amount: number; _id: unknown }) {
  return {
    status: "success",
    amount: order.amount * 100,
    requested_amount: order.amount * 100,
    currency: "NGN",
    reference: order.reference,
    paid_at: new Date().toISOString(),
    metadata: { kind: "offer", orderId: String(order._id) },
    customer: { email: "member@example.com" },
  };
}

async function makeCoach() {
  return User.create({
    role: "coach",
    firstName: "Coach",
    lastName: "Lead",
    email: `coach-${Date.now()}-${Math.random()}@example.com`,
    passwordHash: "x",
    emailVerified: true,
    isLeadCoach: true,
    coachActive: true,
  });
}

async function makeMember(extra: Record<string, unknown> = {}) {
  const user = await createStudent({ emailVerified: true, ...extra });
  await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 20 * DAY), paidMonths: 1 });
  return user;
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_circle";
});

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
  jest.mocked(initializePaystackPayment).mockImplementation(async ({ reference }) => ({
    authorization_url: `https://checkout.paystack.com/${reference}`,
    access_code: "code",
    reference,
  }));
});

afterAll(disconnectDatabase);

describe("who can use the Growth Circle", () => {
  it("lets in members, Brand Build clients, community members and coaches only", async () => {
    const stranger = await createStudent();
    expect((await getCircleAccess(stranger)).hasAccess).toBe(false);

    const member = await makeMember();
    expect(await getCircleAccess(member)).toMatchObject({ hasAccess: true, kind: "member" });

    const expired = await createStudent();
    await Membership.create({ userId: expired._id, accessEndsAt: new Date(Date.now() - 11 * DAY) });
    expect((await getCircleAccess(expired)).hasAccess).toBe(false);
    expect(isLapsed(await getCircleAccess(expired))).toBe(true);

    // Ten grace days after a membership ends, to renew.
    const renewing = await createStudent();
    await Membership.create({ userId: renewing._id, accessEndsAt: new Date(Date.now() - 9 * DAY) });
    expect(await getCircleAccess(renewing)).toMatchObject({ hasAccess: true, inGrace: true, kind: "member" });

    // Never paid: no access, but not lapsed.
    expect(isLapsed(await getCircleAccess(await createStudent()))).toBe(false);

    const client = await createStudent();
    await Engagement.create({ userId: client._id, offer: "brand_build", status: "in_progress", totalPrice: 180000, paidAt: new Date() });
    expect(await getCircleAccess(client)).toMatchObject({ hasAccess: true, kind: "programme" });

    const communityMember = await createStudent({
      paymentStatus: true,
      accessStatus: "active",
      accessEndDate: new Date(Date.now() + 10 * DAY),
    });
    expect(await getCircleAccess(communityMember)).toMatchObject({ hasAccess: true, kind: "community" });

    expect(await getCircleAccess(await makeCoach())).toMatchObject({ hasAccess: true, kind: "team" });
  });

  it("adds calendar months without spilling into the next month", () => {
    expect(addMonths(new Date("2027-01-31T10:00:00Z"), 1).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(addMonths(new Date("2028-01-31T10:00:00Z"), 1).toISOString()).toBe("2028-02-29T10:00:00.000Z");
    expect(addMonths(new Date("2027-03-15T10:00:00Z"), 3).toISOString()).toBe("2027-06-15T10:00:00.000Z");
  });
});

describe("paying for the Growth Circle", () => {
  it("adds one month per payment, exactly once, and welcomes the member", async () => {
    const user = await createStudent({ emailVerified: true });
    signInAs(user);

    const started = await checkout(jsonRequest("/x", "POST", { offer: "growth_circle" }));
    expect(started.status).toBe(200);
    const order = (await Order.findOne({ userId: user._id }))!;
    expect(order).toMatchObject({ offer: "growth_circle", amount: 4800, engagementId: null });

    const tx = successfulTransaction(order);
    await paystackWebhook(signedPaystack(tx));
    await runDeferred();
    jest.mocked(verifyPaystackPayment).mockResolvedValue(tx as never);
    const verified = await verifyOffer(jsonRequest("/x", "POST", { reference: order.reference }));
    expect((await verified.json()).data.circle.accessEndsAt).toBeTruthy();
    await paystackWebhook(signedPaystack(tx));
    await runDeferred();

    const membership = (await Membership.findOne({ userId: user._id }))!;
    const days = (membership.accessEndsAt.getTime() - Date.now()) / DAY;
    expect(days).toBeGreaterThan(27);
    expect(days).toBeLessThan(32);
    expect(membership.paidMonths).toBe(1);
    expect(jest.mocked(sendCircleWelcomeEmail)).toHaveBeenCalledTimes(1);
    expect((await getCircleAccess(user)).hasAccess).toBe(true);
  });

  it("adds an early renewal to the end of the current period", async () => {
    const user = await createStudent({ emailVerified: true });
    const end = new Date(Date.now() + 10 * DAY);
    await Membership.create({ userId: user._id, accessEndsAt: end, paidMonths: 1 });
    signInAs(user);

    await checkout(jsonRequest("/x", "POST", { offer: "growth_circle" }));
    const order = (await Order.findOne({ userId: user._id }))!;
    await paystackWebhook(signedPaystack(successfulTransaction(order)));

    const membership = (await Membership.findOne({ userId: user._id }))!;
    expect(membership.accessEndsAt.toISOString()).toBe(addMonths(end, 1).toISOString());
    expect(membership.paidMonths).toBe(2);
  });

  it("grants Brand Build's included months once, when the programme is completed", async () => {
    const client = await createStudent();
    const engagement = await Engagement.create({
      userId: client._id,
      offer: "brand_build",
      status: "in_progress",
      totalPrice: 180000,
      paidAt: new Date(),
      growthCircleMonthsIncluded: 3,
    });
    signInAs(await makeCoach());

    for (const action of ["complete", "reopen", "complete"]) {
      await patchEngagement(jsonRequest("/x", "PATCH", { action }), params({ id: engagement.id }));
    }

    const membership = (await Membership.findOne({ userId: client._id }))!;
    expect(membership.complimentaryMonths).toBe(3);
    const days = (membership.accessEndsAt.getTime() - Date.now()) / DAY;
    expect(days).toBeGreaterThan(85);
    expect(days).toBeLessThan(95);
  });

  it("reminds members before and after access ends, once each", async () => {
    const soon = await createStudent();
    await Membership.create({ userId: soon._id, accessEndsAt: new Date(Date.now() + 2 * DAY) });
    const ended = await createStudent();
    await Membership.create({ userId: ended._id, accessEndsAt: new Date(Date.now() - DAY) });

    expect((await runConsultingReminders()).circleReminders).toBe(2);
    expect((await runConsultingReminders()).circleReminders).toBe(0);
    const calls = jest.mocked(sendCircleRenewalReminderEmail).mock.calls.map(([input]) => input.expired);
    expect(calls.sort()).toEqual([false, true]);
  });
});

describe("the community feed", () => {
  it("keeps non-members out", async () => {
    signInAs(await createStudent());
    expect((await createPost(jsonRequest("/x", "POST", { body: "Hello" }))).status).toBe(403);
    expect((await listPosts(new Request("http://localhost/api/circle/posts"))).status).toBe(403);
  });

  it("lets members post, and keeps announcements for coaches", async () => {
    const member = await makeMember();
    signInAs(member);
    expect((await createPost(jsonRequest("/x", "POST", { category: "win", body: "Landed my first client!" }))).status).toBe(201);
    expect((await createPost(jsonRequest("/x", "POST", { category: "announcement", body: "Hi all" }))).status).toBe(400);
    expect((await createPost(jsonRequest("/x", "POST", { category: "win", body: "x", linkUrl: "javascript:alert(1)" }))).status).toBe(400);

    signInAs(await makeCoach());
    const announcement = await createPost(jsonRequest("/x", "POST", { category: "announcement", body: "Group coaching Friday", pinned: true }));
    expect(announcement.status).toBe(201);
    expect((await announcement.json()).data.post).toMatchObject({ pinned: true, author: { badge: "Founder" } });
  });

  it("shows pinned posts once, at the top, across pages", async () => {
    const member = await makeMember();
    const coach = await makeCoach();
    await CirclePost.create({ authorId: coach._id, category: "announcement", body: "Pinned", pinned: true, createdAt: new Date(Date.now() - 30 * DAY) });
    for (let index = 0; index < 25; index += 1) {
      await CirclePost.create({ authorId: member._id, category: "win", body: `Win ${index}`, createdAt: new Date(Date.now() - index * 60000) });
    }
    signInAs(member);

    const first = (await (await listPosts(new Request("http://localhost/api/circle/posts"))).json()).data;
    expect(first.posts[0].body).toBe("Pinned");
    expect(first.posts).toHaveLength(21);
    const second = (await (await listPosts(new Request(`http://localhost/api/circle/posts?before=${encodeURIComponent(first.nextBefore)}`))).json()).data;
    expect(second.posts).toHaveLength(5);
    expect(second.posts.some((post: { body: string }) => post.body === "Pinned")).toBe(false);
    expect(second.nextBefore).toBeNull();
  });

  it("counts cheers once per member and keeps comment counts right", async () => {
    const author = await makeMember();
    const post = await CirclePost.create({ authorId: author._id, category: "question", body: "Best time to post?" });
    const fan = await makeMember();
    signInAs(fan);

    await like(jsonRequest("/x", "POST", { liked: true }), params({ id: post.id }));
    const again = await like(jsonRequest("/x", "POST", { liked: true }), params({ id: post.id }));
    expect((await again.json()).data.likeCount).toBe(1);
    const undo = await like(jsonRequest("/x", "POST", { liked: false }), params({ id: post.id }));
    expect((await undo.json()).data.likeCount).toBe(0);

    const commented = await addComment(jsonRequest("/x", "POST", { body: "Tuesday mornings" }), params({ id: post.id }));
    const commentId = (await commented.json()).data.comment.id;
    expect((await CirclePost.findById(post.id))!.commentCount).toBe(1);
    await deleteComment(new Request("http://localhost/x", { method: "DELETE" }), params({ id: commentId }));
    expect((await CirclePost.findById(post.id))!.commentCount).toBe(0);
  });

  it("lets authors and coaches remove posts, and only coaches pin", async () => {
    const author = await makeMember();
    const other = await makeMember();
    const post = await CirclePost.create({ authorId: author._id, category: "win", body: "Mine" });

    signInAs(other);
    expect((await deletePost(new Request("http://localhost/x", { method: "DELETE" }), params({ id: post.id }))).status).toBe(403);
    expect((await pinPost(jsonRequest("/x", "PATCH", { pinned: true }), params({ id: post.id }))).status).toBe(403);

    signInAs(await makeCoach());
    expect((await pinPost(jsonRequest("/x", "PATCH", { pinned: true }), params({ id: post.id }))).status).toBe(200);
    expect((await deletePost(new Request("http://localhost/x", { method: "DELETE" }), params({ id: post.id }))).status).toBe(200);
    expect((await CirclePost.findById(post.id))!.deletedAt).toBeTruthy();
  });
});

describe("live sessions", () => {
  it("lets coaches schedule sessions and members RSVP", async () => {
    const member = await makeMember();
    const startsAt = new Date(Date.now() + 3 * DAY).toISOString();

    signInAs(member);
    expect((await createEvent(jsonRequest("/x", "POST", { title: "Coaching", startsAt }))).status).toBe(403);

    signInAs(await makeCoach());
    expect((await createEvent(jsonRequest("/x", "POST", { title: "Past", startsAt: new Date(Date.now() - 3 * DAY).toISOString() }))).status).toBe(400);
    const created = await createEvent(
      jsonRequest("/x", "POST", { title: "Monthly coaching", kind: "group_coaching", startsAt, durationMinutes: 90, joinUrl: "https://meet.example.com/x" })
    );
    expect(created.status).toBe(201);
    const eventId = (await created.json()).data.id;

    signInAs(member);
    await rsvp(jsonRequest("/x", "POST", { going: true }), params({ id: eventId }));
    const twice = await rsvp(jsonRequest("/x", "POST", { going: true }), params({ id: eventId }));
    expect((await twice.json()).data.rsvpCount).toBe(1);
  });
});

describe("gifting membership", () => {
  it("lets the lead coach gift months to a client by email", async () => {
    const { POST: gift } = await import("../../src/app/api/coach/circle/members/route");
    const client = await createStudent({ email: "gift@example.com" });

    signInAs(await createStudent());
    expect((await gift(jsonRequest("/x", "POST", { email: "gift@example.com", months: 2 }))).status).toBe(403);

    signInAs(await makeCoach());
    expect((await gift(jsonRequest("/x", "POST", { email: "nobody@example.com", months: 1 }))).status).toBe(404);
    expect((await gift(jsonRequest("/x", "POST", { email: "gift@example.com", months: 2 }))).status).toBe(201);
    expect((await Membership.findOne({ userId: client._id }))!.complimentaryMonths).toBe(2);
    expect((await getCircleAccess(client)).hasAccess).toBe(true);
  });
});
