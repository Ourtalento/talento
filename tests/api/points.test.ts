import { POST as checkout } from "../../src/app/api/app/v1/catalogue/checkout/route";
import { POST as quote } from "../../src/app/api/app/v1/catalogue/quote/route";
import { POST as checkIn } from "../../src/app/api/app/v1/check-ins/route";
import { POST as joinClass } from "../../src/app/api/app/v1/classes/[id]/join/route";
import { GET as listClasses } from "../../src/app/api/app/v1/classes/route";
import { GET as myPoints } from "../../src/app/api/app/v1/points/route";
import { PATCH as patchTask } from "../../src/app/api/app/v1/tasks/[id]/route";
import { POST as adjustRoute } from "../../src/app/api/coach/points/[userId]/adjust/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { checkInTicket, saveEvent, saveLibraryItem, saveProduct } from "../../src/lib/catalogue/admin";
import { applyCataloguePayment, refundCatalogueOrder, releaseExpiredHolds } from "../../src/lib/catalogue/checkout";
import { addDays, lagosDay } from "../../src/lib/lagos-time";
import { awardPoints, DAILY_POINTS_CAP, maxPointsFor } from "../../src/lib/points";
import { getCurrentUserDocument } from "../../src/lib/server-auth";
import { reviewProof } from "../../src/lib/showing-up-admin";
import { CircleEvent } from "../../src/models/CircleEvent";
import { EventBooking } from "../../src/models/EventBooking";
import { Goal } from "../../src/models/Goal";
import { Membership } from "../../src/models/Membership";
import { Order } from "../../src/models/Order";
import { PointsDay } from "../../src/models/PointsDay";
import { PointsEntry } from "../../src/models/PointsEntry";
import { Product } from "../../src/models/Product";
import { ProofSubmission } from "../../src/models/ProofSubmission";
import { Task } from "../../src/models/Task";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/server-auth", () => ({ getCurrentUserDocument: jest.fn() }));
jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/app-push", () => ({
  sendPushToUser: jest.fn().mockResolvedValue({ sent: 1 }),
  sendPushToMany: jest.fn().mockResolvedValue({ sent: 1 }),
}));
jest.mock("../../src/lib/mailer", () => ({ ...jest.requireActual("../../src/lib/mailer"), sendGrowthEmail: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  isPaystackEnabled: () => true,
  initializePaystackPayment: jest.fn().mockResolvedValue({ authorization_url: "https://checkout.paystack.test/abc" }),
}));

const signedIn = jest.mocked(getCurrentUserDocument);
const DAY = 24 * 60 * 60 * 1000;
const MIN = 60 * 1000;
const lagos = (d: Date) => new Date(d.getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);
const json = async (response: Response) => (await response.json()).data;
const byId = (id: string) => ({ params: Promise.resolve({ id }) });

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function person({ paid = true, points = 0 } = {}) {
  const user = await createStudent({ emailVerified: true, track: "consulting", pointsBalance: points });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  // A starting balance comes with its ledger entry, as in real life.
  if (points) await PointsEntry.create({ userId: user._id, amount: points, reason: "adjustment", key: "start", day: lagosDay(), note: "Starting balance" });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, id: String(user._id), token: accessToken };
}

async function lead() {
  return User.create({ firstName: "Precious", lastName: "Evans", email: `lead${Math.random()}@example.com`, passwordHash: "x", phone: "0", role: "coach", isLeadCoach: true, emailVerified: true });
}

const balanceOf = async (id: unknown) => (await User.findById(id).lean<{ pointsBalance: number }>())?.pointsBalance;

/** Ledger and cached balance always agree. */
async function expectLedgerMatches(id: unknown) {
  const [sum] = await PointsEntry.aggregate([{ $match: { userId: (await User.findById(id))!._id } }, { $group: { _id: null, total: { $sum: "$amount" } } }]);
  expect(await balanceOf(id)).toBe(sum?.total ?? 0);
}

async function workbook() {
  return saveLibraryItem(await lead(), { title: "Brand workbook", type: "ebook", access: "paid", priceNgn: "3500", fileUrl: "https://files.example/book.pdf", published: "on" });
}

const merch = (sku: string, extra: Record<string, unknown> = {}) => ({
  items: [{ type: "product", id: "keep-showing-up-hoodie", sku, qty: 1 }],
  delivery: { name: "Ada", phone: "0800", address: "12 Admiralty Way", area: "Lekki" },
  ...extra,
});

async function hoodie(stock = 3) {
  const product = await saveProduct(await lead(), {
    name: "Keep Showing Up hoodie",
    category: "hoodie",
    variants: `M | Black | #14161A | 25000 | ${stock}`,
    published: "on",
  });
  return { product, sku: product.variants[0].sku as string };
}

const stockOf = async (id: unknown) => (await Product.findById(id))?.variants[0].stock;

beforeAll(async () => {
  await resetDatabase();
  // The unique keys that stop double awards must exist before the races below.
  await PointsEntry.createIndexes();
  await PointsDay.createIndexes();
}, 30000);

beforeEach(async () => {
  await resetDatabase();
  signedIn.mockReset();
  process.env.PAYSTACK_SECRET_KEY = "sk_test_x";
});

afterAll(disconnectDatabase);

describe("earning", () => {
  it("pays each action once, even when the same award races itself", async () => {
    const { user } = await person();
    const results = await Promise.all(Array.from({ length: 5 }, () => awardPoints(user._id, "proof_approved", "proof:abc")));
    expect(results.reduce((sum, r) => sum + r.awarded, 0)).toBe(5);
    expect(await PointsEntry.countDocuments({ userId: user._id })).toBe(1);
    expect(await balanceOf(user._id)).toBe(5);
  });

  it("never gives more than the daily limit, even when awards land together", async () => {
    const { user } = await person();
    await Promise.all(["a", "b", "c", "d"].map((k) => awardPoints(user._id, "event_attended", `event:${k}`)));
    expect(await balanceOf(user._id)).toBe(DAILY_POINTS_CAP);
    expect((await PointsDay.findOne({ userId: user._id }))?.earned).toBe(DAILY_POINTS_CAP);
    await expectLedgerMatches(user._id);

    // The next day starts again.
    const tomorrow = new Date(Date.now() + DAY);
    expect((await awardPoints(user._id, "event_attended", "event:e", tomorrow)).awarded).toBe(25);
  });

  it("gives the day bonus once every task is done, and the 7-day streak bonus", async () => {
    const { user, token } = await person();
    const goal = await Goal.create({ userId: user._id, title: "Grow my brand" });
    const today = lagosDay();
    // Six finished days before today.
    for (let i = 1; i <= 6; i += 1) await Task.create({ userId: user._id, goalId: goal._id, day: addDays(today, -i), title: `Day ${i}`, done: true });
    const [first, second] = await Task.create([
      { userId: user._id, goalId: goal._id, day: today, title: "Post" },
      { userId: user._id, goalId: goal._id, day: today, title: "Apply" },
    ]);
    const tick = (id: unknown, done: boolean) => patchTask(authed("/x", "PATCH", token, { done }), byId(String(id)));

    await tick(first._id, true);
    expect(await balanceOf(user._id)).toBe(0);
    await tick(second._id, true);
    expect(await balanceOf(user._id)).toBe(5 + 20);
    // Unticking keeps the points; ticking again doesn't pay twice.
    await tick(second._id, false);
    await tick(second._id, true);
    expect(await balanceOf(user._id)).toBe(25);
    expect((await PointsEntry.find({ userId: user._id }).lean<{ reason: string }[]>()).map((e) => e.reason).sort()).toEqual(["streak_7", "tasks_day"]);
  });

  it("pays for an approved proof, a weekly check-in and a door check-in, once each", async () => {
    const { user, token } = await person();
    const coach = await lead();
    const proof = await ProofSubmission.create({ userId: user._id, day: lagosDay(), files: [{ publicId: "p/1" }] });
    await reviewProof(coach, String(proof._id), "approve", "");
    expect(await balanceOf(user._id)).toBe(5);

    const body = { mood: "good", energy: "high" };
    await checkIn(authed("/x", "POST", token, body));
    await checkIn(authed("/x", "POST", token, { ...body, wins: "Updated" }));
    expect(await balanceOf(user._id)).toBe(15);

    const start = new Date(Date.now() + DAY);
    const event = await saveEvent(coach, { title: "Show Up Lagos", mode: "in_person", venue: "Gbagada", startsAt: lagos(start), endsAt: lagos(new Date(start.getTime() + 3 * 3600000)), priceNgn: "0", capacity: "0", registrationOpen: "on", published: "on" });
    const booking = await EventBooking.create({ eventId: event._id, userId: user._id, status: "confirmed", ticketCode: "OT-TEST01", confirmedAt: new Date() });
    await checkInTicket(coach, booking.ticketCode);
    await checkInTicket(coach, booking.ticketCode);
    expect(await balanceOf(user._id)).toBe(40);
    await expectLedgerMatches(user._id);
  });

  it("only gives a class link through joining, inside the class window, and counts attendance once", async () => {
    const member = await person();
    const outsider = await person({ paid: false });
    const coach = await lead();
    const live = await CircleEvent.create({ title: "Group coaching", startsAt: new Date(Date.now() - 10 * MIN), durationMinutes: 60, hostId: coach._id, joinUrl: "https://meet.example/live" });
    const later = await CircleEvent.create({ title: "Later", startsAt: new Date(Date.now() + DAY), hostId: coach._id, joinUrl: "https://meet.example/later" });

    const list = await json(await listClasses(authed("/x", "GET", member.token)));
    expect(list.upcoming.every((c: { joinUrl: string }) => c.joinUrl === "")).toBe(true);

    expect((await joinClass(authed("/x", "POST", outsider.token, {}), byId(String(live._id)))).status).toBe(403);
    expect((await joinClass(authed("/x", "POST", member.token, {}), byId(String(later._id)))).status).toBe(409);

    const joined = await json(await joinClass(authed("/x", "POST", member.token, {}), byId(String(live._id))));
    expect(joined).toMatchObject({ url: "https://meet.example/live", pointsAwarded: 15 });
    const again = await json(await joinClass(authed("/x", "POST", member.token, {}), byId(String(live._id))));
    expect(again.pointsAwarded).toBe(0);
    expect((await CircleEvent.findById(live._id))?.attendedUserIds.map(String)).toEqual([member.id]);
    expect(await balanceOf(member.user._id)).toBe(15);
  });
});

describe("spending", () => {
  it("caps points at half the price, in steps of 100, and never on event tickets", async () => {
    expect(maxPointsFor(3500)).toBe(300);
    expect(maxPointsFor(25000)).toBe(2500);
    await workbook();
    const ada = await person({ points: 1000 });
    const basket = (points: unknown) => ({ items: [{ type: "library", id: "brand-workbook" }], points });

    const priced = await json(await quote(authed("/x", "POST", ada.token, basket(300))));
    expect(priced).toMatchObject({ total: 2000, points: { used: 300, discount: 1500, balance: 1000, max: 300 } });
    expect((await quote(authed("/x", "POST", ada.token, basket(400)))).status).toBe(400);
    expect((await quote(authed("/x", "POST", ada.token, basket(150)))).status).toBe(400);

    const poor = await person({ points: 100 });
    expect((await quote(authed("/x", "POST", poor.token, basket(200)))).status).toBe(409);

    const start = new Date(Date.now() + 3 * DAY);
    await saveEvent(await lead(), { title: "Paid night", mode: "in_person", venue: "VI", startsAt: lagos(start), endsAt: lagos(new Date(start.getTime() + 3600000)), priceNgn: "5000", capacity: "0", registrationOpen: "on", published: "on" });
    expect((await quote(authed("/x", "POST", ada.token, { items: [{ type: "event", id: "paid-night" }], points: 100 }))).status).toBe(400);
  });

  it("takes points with the order, and only one of two racing orders can spend the same points", async () => {
    const { product, sku } = await hoodie(3);
    const ada = await person({ points: 2500 });
    const tries = await Promise.all([1, 2].map(() => checkout(authed("/x", "POST", ada.token, merch(sku, { points: 2500 })))));
    expect(tries.map((r) => r.status).sort()).toEqual([201, 409]);

    const orders = await Order.find({ userId: ada.user._id, status: "pending" });
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ amount: 25000 - 12500, pointsUsed: 2500, pointsDiscount: 12500, pointsHeld: true });
    expect(await balanceOf(ada.user._id)).toBe(0);
    // Only the order that went through holds a unit.
    expect(await stockOf(product._id)).toBe(2);
    await expectLedgerMatches(ada.user._id);
  });

  it("gives points back once when the hold runs out, and takes them again if a late payment lands", async () => {
    const { sku } = await hoodie(3);
    const ada = await person({ points: 500 });
    const started = await json(await checkout(authed("/x", "POST", ada.token, merch(sku, { points: 500 }))));
    expect(started.order).toMatchObject({ total: 22500, pointsUsed: 500, pointsDiscount: 2500 });
    expect(await balanceOf(ada.user._id)).toBe(0);

    const later = new Date(Date.now() + 31 * MIN);
    await releaseExpiredHolds(later);
    await releaseExpiredHolds(later);
    expect(await balanceOf(ada.user._id)).toBe(500);

    const paid = await applyCataloguePayment({ reference: started.order.reference, status: "success", amount: 22500 * 100, currency: "NGN", paid_at: new Date().toISOString(), metadata: { kind: "catalogue" } });
    expect(paid).toMatchObject({ ok: true, applied: true });
    expect(await balanceOf(ada.user._id)).toBe(0);
    expect(await Order.findOne({ reference: started.order.reference })).toMatchObject({ status: "paid", pointsHeld: true, pointsShortfall: 0 });
    await expectLedgerMatches(ada.user._id);
  });

  it("still honours a late payment when the points were spent meanwhile, and notes the gap", async () => {
    const { sku } = await hoodie(3);
    const ada = await person({ points: 500 });
    const started = await json(await checkout(authed("/x", "POST", ada.token, merch(sku, { points: 500 }))));
    await releaseExpiredHolds(new Date(Date.now() + 31 * MIN));
    // Spent on something else.
    await workbook();
    await json(await checkout(authed("/x", "POST", ada.token, { items: [{ type: "library", id: "brand-workbook" }], points: 300 })));

    await applyCataloguePayment({ reference: started.order.reference, status: "success", amount: 22500 * 100, currency: "NGN", paid_at: new Date().toISOString(), metadata: { kind: "catalogue" } });
    expect(await Order.findOne({ reference: started.order.reference })).toMatchObject({ status: "paid", pointsHeld: false, pointsShortfall: 500 });
    expect(await balanceOf(ada.user._id)).toBe(200);
    await expectLedgerMatches(ada.user._id);
  });

  it("gives points back when an order is refunded", async () => {
    const { sku } = await hoodie(3);
    const ada = await person({ points: 1000 });
    const started = await json(await checkout(authed("/x", "POST", ada.token, merch(sku, { points: 1000 }))));
    await applyCataloguePayment({ reference: started.order.reference, status: "success", amount: 20000 * 100, currency: "NGN", paid_at: new Date().toISOString(), metadata: { kind: "catalogue" } });
    expect(await balanceOf(ada.user._id)).toBe(0);

    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ status: true }), { status: 200 }));
    await refundCatalogueOrder(started.order.id);
    await refundCatalogueOrder(started.order.id).catch(() => null);
    fetchMock.mockRestore();
    expect(await balanceOf(ada.user._id)).toBe(1000);
    await expectLedgerMatches(ada.user._id);
  });
});

describe("the team", () => {
  it("lets only admins and the lead coach adjust, with a reason, never below zero", async () => {
    const ada = await person({ paid: false });
    const adjust = (body: unknown) =>
      adjustRoute(new Request("http://localhost/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), {
        params: Promise.resolve({ userId: ada.id }),
      });

    signedIn.mockResolvedValue(await User.create({ firstName: "Co", lastName: "Ach", email: "coach@example.com", passwordHash: "x", phone: "0", role: "coach", emailVerified: true }) as never);
    expect((await adjust({ amount: 50, note: "Thanks" })).status).toBe(403);

    signedIn.mockResolvedValue((await lead()) as never);
    expect((await adjust({ amount: 50, note: "" })).status).toBe(400);
    expect((await adjust({ amount: 1.5, note: "x" })).status).toBe(400);
    expect((await json(await adjust({ amount: 50, note: "Helped at the meetup" }))).balance).toBe(50);
    expect((await adjust({ amount: -60, note: "Mistake" })).status).toBe(409);
    expect((await json(await adjust({ amount: -20, note: "Mistake" }))).balance).toBe(30);

    const mine = await json(await myPoints(authed("/x", "GET", ada.token)));
    expect(mine).toMatchObject({ balance: 30, dailyCap: DAILY_POINTS_CAP });
    expect(mine.entries.map((e: { amount: number; note: string }) => [e.amount, e.note])).toEqual([
      [-20, "Mistake"],
      [50, "Helped at the meetup"],
    ]);
    expect(mine.rules.length).toBeGreaterThan(0);
    await expectLedgerMatches(ada.id);
  });
});
