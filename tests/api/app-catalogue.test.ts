import { POST as checkout } from "../../src/app/api/app/v1/catalogue/checkout/route";
import { GET as getCatalogueOrder } from "../../src/app/api/app/v1/catalogue/orders/[reference]/route";
import { POST as quote } from "../../src/app/api/app/v1/catalogue/quote/route";
import { GET as listClasses } from "../../src/app/api/app/v1/classes/route";
import { DELETE as cancelBooking, POST as bookEvent } from "../../src/app/api/app/v1/events/[slug]/book/route";
import { GET as getEvent } from "../../src/app/api/app/v1/events/[slug]/route";
import { POST as openItem } from "../../src/app/api/app/v1/library/[slug]/open/route";
import { POST as buyWithPoints } from "../../src/app/api/app/v1/library/[slug]/points/route";
import { GET as listLibrary } from "../../src/app/api/app/v1/library/route";
import { GET as listProducts } from "../../src/app/api/app/v1/products/route";
import { issueAppTokens } from "../../src/lib/app-auth";
import { sendPushToUser } from "../../src/lib/app-push";
import { checkInTicket, saveEvent, saveLibraryItem, saveProduct, createPromo } from "../../src/lib/catalogue/admin";
import { advanceFulfilment, applyCataloguePayment, refundCatalogueOrder, releaseExpiredHolds } from "../../src/lib/catalogue/checkout";
import { parseTicketCode } from "../../src/lib/catalogue/events";
import { initializePaystackPayment, verifyPaystackPayment } from "../../src/lib/paystack";
import { CircleEvent } from "../../src/models/CircleEvent";
import { Entitlement } from "../../src/models/Entitlement";
import { EventBooking } from "../../src/models/EventBooking";
import { Membership } from "../../src/models/Membership";
import { Order } from "../../src/models/Order";
import { PointsEntry } from "../../src/models/PointsEntry";
import { Product } from "../../src/models/Product";
import { PromoCode } from "../../src/models/PromoCode";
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
jest.mock("../../src/lib/mailer", () => ({ ...jest.requireActual("../../src/lib/mailer"), sendGrowthEmail: jest.fn().mockResolvedValue(undefined) }));
jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  isPaystackEnabled: () => true,
  initializePaystackPayment: jest.fn().mockResolvedValue({ authorization_url: "https://checkout.paystack.test/abc" }),
  verifyPaystackPayment: jest.fn(),
}));

const push = jest.mocked(sendPushToUser);
const DAY = 24 * 60 * 60 * 1000;
const lagos = (d: Date) => new Date(d.getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);

function authed(url: string, method: string, token: string, body?: unknown) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const bySlug = (slug: string) => ({ params: Promise.resolve({ slug }) });
const json = async (response: Response) => (await response.json()).data;

async function person({ paid = true } = {}) {
  const user = await createStudent({ emailVerified: true, track: "consulting" });
  if (paid) await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 30 * DAY), paidMonths: 1 });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, id: String(user._id), token: accessToken };
}

async function lead() {
  return User.create({ firstName: "Precious", lastName: "Evans", email: `lead${Math.random()}@example.com`, passwordHash: "x", phone: "0", role: "coach", isLeadCoach: true, emailVerified: true });
}

async function makeEvent(overrides: Record<string, unknown> = {}) {
  const start = new Date(Date.now() + 3 * DAY);
  return saveEvent(await lead(), {
    title: "Show Up Lagos",
    mode: "in_person",
    venue: "The Zone, Gbagada",
    startsAt: lagos(start),
    endsAt: lagos(new Date(start.getTime() + 3 * 60 * 60 * 1000)),
    priceNgn: "0",
    capacity: "0",
    registrationOpen: "on",
    published: "on",
    ...overrides,
  });
}

async function makeHoodie(stock = 2) {
  return saveProduct(await lead(), {
    name: "Keep Showing Up hoodie",
    category: "hoodie",
    variants: `M | Black | #14161A | 25000 | ${stock}\nL | Black | #14161A | 25000 | 5`,
    published: "on",
  });
}

const merchBasket = (items: unknown[], extra: Record<string, unknown> = {}) => ({
  items,
  delivery: { name: "Ada", phone: "0800", address: "12 Admiralty Way", area: "Lekki" },
  ...extra,
});

/** A successful Paystack transaction for an order. */
const paystackSuccess = (reference: string, amount: number) => ({
  reference,
  status: "success",
  amount: amount * 100,
  currency: "NGN",
  paid_at: new Date().toISOString(),
  metadata: { kind: "catalogue" },
});

beforeEach(async () => {
  await resetDatabase();
  push.mockClear();
  process.env.PAYSTACK_SECRET_KEY = "sk_test_x";
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("events", () => {
  it("books a free event with a ticket and QR, and lets the person give the place back", async () => {
    const ada = await person({ paid: false });
    const event = await makeEvent();
    const booked = await bookEvent(authed(`/api/app/v1/events/${event.slug}/book`, "POST", ada.token), bySlug(event.slug));
    expect(booked.status).toBe(201);
    expect(push).toHaveBeenCalledWith(ada.id, expect.objectContaining({ title: "You’re booked" }));

    const detail = await json(await getEvent(authed(`/api/app/v1/events/${event.slug}`, "GET", ada.token), bySlug(event.slug)));
    expect(detail.event.booking).toMatchObject({ status: "confirmed", checkedIn: false });
    expect(detail.ticketQr).toMatch(/^data:image\/png;base64,/);

    expect((await bookEvent(authed(`/api/app/v1/events/${event.slug}/book`, "POST", ada.token), bySlug(event.slug))).status).toBe(409);
    await cancelBooking(authed(`/api/app/v1/events/${event.slug}/book`, "DELETE", ada.token), bySlug(event.slug));
    expect((await EventBooking.findOne({ eventId: event._id }))?.status).toBe("cancelled");
  });

  it("stops booking when the event is full", async () => {
    const event = await makeEvent({ capacity: "1" });
    const a = await person();
    const b = await person();
    expect((await bookEvent(authed("/x", "POST", a.token), bySlug(event.slug))).status).toBe(201);
    const full = await bookEvent(authed("/x", "POST", b.token), bySlug(event.slug));
    expect(full.status).toBe(409);
    expect((await full.json()).message).toMatch(/full/);
  });

  it("holds a paid ticket's place during checkout and confirms it once paid", async () => {
    const ada = await person();
    const other = await person();
    const event = await makeEvent({ priceNgn: "5000", capacity: "1" });
    expect((await bookEvent(authed("/x", "POST", ada.token), bySlug(event.slug))).status).toBe(409);

    const started = await json(await checkout(authed("/x", "POST", ada.token, { items: [{ type: "event", id: event.slug }] })));
    expect(started.authorizationUrl).toBe("https://checkout.paystack.test/abc");
    expect(jest.mocked(initializePaystackPayment).mock.calls.at(-1)?.[0]).toMatchObject({ amount: 5000, metadata: expect.objectContaining({ kind: "catalogue" }) });

    // The held place counts against capacity.
    const blocked = await checkout(authed("/x", "POST", other.token, { items: [{ type: "event", id: event.slug }] }));
    expect(blocked.status).toBe(409);

    expect((await applyCataloguePayment(paystackSuccess(started.order.reference, 4000))).ok).toBe(false);
    expect(await applyCataloguePayment(paystackSuccess(started.order.reference, 5000))).toEqual({ ok: true, applied: true });
    expect(await applyCataloguePayment(paystackSuccess(started.order.reference, 5000))).toEqual({ ok: true, applied: false });
    expect((await EventBooking.findOne({ userId: ada.id }))?.status).toBe("confirmed");
  });

  it("checks tickets in at the door, once", async () => {
    const coach = await lead();
    const ada = await person();
    const event = await makeEvent();
    await bookEvent(authed("/x", "POST", ada.token), bySlug(event.slug));
    const { ticketCode } = (await EventBooking.findOne({ userId: ada.id }))!;
    const first = await checkInTicket(coach, JSON.stringify({ v: 1, ticket: ticketCode }));
    expect(first).toMatchObject({ code: ticketCode, already: false, event: "Show Up Lagos" });
    expect((await checkInTicket(coach, ticketCode.toLowerCase())).already).toBe(true);
    await expect(checkInTicket(coach, "OT-NOPE")).rejects.toThrow(/No ticket/);
    expect(parseTicketCode(" ot-ab12 ")).toBe("OT-AB12");
  });
});

describe("library", () => {
  it("opens items by access level and sells paid ones", async () => {
    const coach = await lead();
    await saveLibraryItem(coach, { title: "CV templates", type: "template", access: "free", fileUrl: "https://files.example/cv.zip", published: "on" });
    await saveLibraryItem(coach, { title: "Remote job hunting", type: "video", access: "members", fileUrl: "https://video.example/remote", published: "on" });
    await saveLibraryItem(coach, { title: "Brand workbook", type: "ebook", access: "paid", priceNgn: "3500", fileUrl: "https://files.example/book.pdf", published: "on" });
    await saveLibraryItem(coach, { title: "Unpublished", type: "ebook", access: "free", published: "" });

    const free = await person({ paid: false });
    const list = await json(await listLibrary(authed("/x", "GET", free.token)));
    expect(list.items.map((i: { title: string; locked: boolean }) => [i.title, i.locked])).toEqual([
      ["CV templates", false],
      ["Remote job hunting", true],
      ["Brand workbook", true],
    ]);

    const open = (slug: string, token: string) => openItem(authed("/x", "POST", token, {}), bySlug(slug));
    expect((await json(await open("cv-templates", free.token))).url).toBe("https://files.example/cv.zip");
    expect((await open("remote-job-hunting", free.token)).status).toBe(403);
    expect((await open("brand-workbook", free.token)).status).toBe(403);

    const member = await person();
    expect((await open("remote-job-hunting", member.token)).status).toBe(200);
    // Members still buy paid items.
    const started = await json(await checkout(authed("/x", "POST", member.token, { items: [{ type: "library", id: "brand-workbook" }] })));
    await applyCataloguePayment(paystackSuccess(started.order.reference, 3500));
    expect(await Entitlement.exists({ userId: member.id })).toBeTruthy();
    expect((await json(await open("brand-workbook", member.token))).url).toBe("https://files.example/book.pdf");
    expect((await checkout(authed("/x", "POST", member.token, { items: [{ type: "library", id: "brand-workbook" }] }))).status).toBe(409);
  });
});

describe("library with points", () => {
  it("sells a paid item for its points price, once, and only with enough points", async () => {
    const coach = await lead();
    await saveLibraryItem(coach, { title: "Test 44", type: "ebook", access: "paid", priceNgn: "5000", pricePoints: "10000", fileUrl: "https://files.example/t.pdf", published: "on" });
    await saveLibraryItem(coach, { title: "Money only", type: "ebook", access: "paid", priceNgn: "5000", fileUrl: "https://files.example/m.pdf", published: "on" });
    const buy = (slug: string, token: string) => buyWithPoints(authed("/x", "POST", token, {}), bySlug(slug));
    const open = (slug: string, token: string) => openItem(authed("/x", "POST", token, {}), bySlug(slug));

    const ada = await person({ paid: false });
    await User.updateOne({ _id: ada.id }, { $set: { pointsBalance: 9000 } });
    const short = await buy("test-44", ada.token);
    expect(short.status).toBe(409);
    expect((await short.json()).message).toMatch(/10,000 points/);
    expect(await Entitlement.exists({ userId: ada.id })).toBeFalsy();

    await User.updateOne({ _id: ada.id }, { $set: { pointsBalance: 12000 } });
    const bought = await buy("test-44", ada.token);
    expect(bought.status).toBe(200);
    expect((await User.findById(ada.id).lean<{ pointsBalance: number }>())!.pointsBalance).toBe(2000);
    expect(await PointsEntry.countDocuments({ userId: ada.id, amount: -10000 })).toBe(1);
    const order = await Order.findOne({ userId: ada.id }).lean<{ status: string; amount: number; pointsUsed: number }>();
    expect(order).toMatchObject({ status: "paid", amount: 0, pointsUsed: 10000 });
    expect((await json(await open("test-44", ada.token))).url).toBe("https://files.example/t.pdf");

    // Not twice, and not for items without a points price.
    expect((await buy("test-44", ada.token)).status).toBe(409);
    expect((await buy("money-only", ada.token)).status).toBe(400);
    expect((await User.findById(ada.id).lean<{ pointsBalance: number }>())!.pointsBalance).toBe(2000);
  }, 30_000);
});

describe("merch", () => {
  it("takes stock at checkout, refuses to oversell and puts back what it took", async () => {
    const hoodie = await makeHoodie(1);
    const ada = await person();
    const bola = await person();
    const [m, l] = hoodie.variants.map((v: { sku: string }) => v.sku);

    const started = await json(await checkout(authed("/x", "POST", ada.token, merchBasket([{ type: "product", id: hoodie.slug, sku: m, qty: 1 }]))));
    expect(started.order.total).toBe(25000);
    let products = await json(await listProducts(authed("/x", "GET", bola.token)));
    expect(products.products[0].variants.find((v: { sku: string }) => v.sku === m).inStock).toBe(false);

    // A basket with an L and the sold-out M takes nothing.
    const soldOut = await checkout(authed("/x", "POST", bola.token, merchBasket([{ type: "product", id: hoodie.slug, sku: l, qty: 2 }, { type: "product", id: hoodie.slug, sku: m, qty: 1 }])));
    expect(soldOut.status).toBe(409);
    expect((await Product.findById(hoodie._id))?.variants.find((v: { sku: string }) => v.sku === l)?.stock).toBe(5);

    // After 30 minutes unpaid, the M goes back on sale.
    expect(await releaseExpiredHolds(new Date(Date.now() + 31 * 60 * 1000))).toEqual({ released: 1 });
    products = await json(await listProducts(authed("/x", "GET", bola.token)));
    expect(products.products[0].variants.find((v: { sku: string }) => v.sku === m).inStock).toBe(true);

    // A payment that lands after the hold still counts, and takes the unit again.
    expect(await applyCataloguePayment(paystackSuccess(started.order.reference, 25000))).toEqual({ ok: true, applied: true });
    const paid = await Order.findOne({ reference: started.order.reference });
    expect(paid?.status).toBe("paid");
    expect(paid?.get("fulfilment.status")).toBe("paid");
    expect((await Product.findById(hoodie._id))?.variants.find((v: { sku: string }) => v.sku === m)?.stock).toBe(0);
  });

  it("puts stock back if the order can't be saved", async () => {
    const hoodie = await makeHoodie(2);
    const ada = await person();
    const sku = hoodie.variants[0].sku;
    const create = jest.spyOn(Order, "create").mockRejectedValueOnce(new Error("database hiccup") as never);
    const failed = await checkout(authed("/x", "POST", ada.token, merchBasket([{ type: "product", id: hoodie.slug, sku, qty: 2 }])));
    create.mockRestore();
    expect(failed.status).toBe(500);
    expect((await Product.findById(hoodie._id))?.variants[0].stock).toBe(2);
  });

  it("applies promo codes and checks them", async () => {
    const hoodie = await makeHoodie(5);
    const ada = await person();
    await createPromo(await lead(), { code: "showup10", kind: "percent", value: "10", maxUses: "1" });
    const sku = hoodie.variants[0].sku;
    const priced = await json(await quote(authed("/x", "POST", ada.token, { items: [{ type: "product", id: hoodie.slug, sku, qty: 2 }], promoCode: "SHOWUP10" })));
    expect(priced).toMatchObject({ subtotal: 50000, discount: 5000, total: 45000, promoCode: "SHOWUP10" });

    const started = await json(await checkout(authed("/x", "POST", ada.token, merchBasket([{ type: "product", id: hoodie.slug, sku, qty: 2 }], { promoCode: "showup10" }))));
    await applyCataloguePayment(paystackSuccess(started.order.reference, 45000));
    expect((await PromoCode.findOne({ code: "SHOWUP10" }))?.uses).toBe(1);
    const usedUp = await quote(authed("/x", "POST", ada.token, { items: [{ type: "product", id: hoodie.slug, sku, qty: 1 }], promoCode: "SHOWUP10" }));
    expect((await usedUp.json()).message).toMatch(/used up/);
  });

  it("needs a delivery address, and moves orders through fulfilment with a push each time", async () => {
    const hoodie = await makeHoodie(5);
    const ada = await person();
    const sku = hoodie.variants[0].sku;
    const noAddress = await checkout(authed("/x", "POST", ada.token, { items: [{ type: "product", id: hoodie.slug, sku, qty: 1 }] }));
    expect((await noAddress.json()).message).toMatch(/delivery address/);

    const started = await json(await checkout(authed("/x", "POST", ada.token, merchBasket([{ type: "product", id: hoodie.slug, sku, qty: 1 }]))));
    await applyCataloguePayment(paystackSuccess(started.order.reference, 25000));
    push.mockClear();
    await advanceFulfilment(started.order.id, "packed");
    await advanceFulfilment(started.order.id, "shipped", "Rider: Tunde, 0803 000 0000");
    expect(push.mock.calls.map(([, p]) => p.title)).toEqual(["Your order is packed", "Your order is on its way"]);
    expect(push.mock.calls[1][1].body).toBe("Rider: Tunde, 0803 000 0000");

    jest.mocked(verifyPaystackPayment).mockResolvedValue(null as never);
    const tracked = await json(await getCatalogueOrder(authed("/x", "GET", ada.token), { params: Promise.resolve({ reference: started.order.reference }) }));
    expect(tracked.order.fulfilment.history.map((h: { status: string }) => h.status)).toEqual(["paid", "packed", "shipped"]);
  });

  it("refunds through Paystack and puts unshipped stock back", async () => {
    const hoodie = await makeHoodie(3);
    const ada = await person();
    const sku = hoodie.variants[0].sku;
    const started = await json(await checkout(authed("/x", "POST", ada.token, merchBasket([{ type: "product", id: hoodie.slug, sku, qty: 2 }]))));
    await applyCataloguePayment(paystackSuccess(started.order.reference, 50000));
    expect((await Product.findById(hoodie._id))?.variants[0].stock).toBe(1);

    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ status: true }), { status: 200 }));
    const refunded = await refundCatalogueOrder(started.order.id);
    expect(fetchMock).toHaveBeenCalledWith("https://api.paystack.co/refund", expect.objectContaining({ method: "POST" }));
    fetchMock.mockRestore();
    expect(refunded.status).toBe("refunded");
    expect((await Product.findById(hoodie._id))?.variants[0].stock).toBe(3);
  });

  it("keeps baskets to one kind of thing", async () => {
    const hoodie = await makeHoodie();
    const event = await makeEvent();
    const ada = await person();
    const mixed = await quote(authed("/x", "POST", ada.token, { items: [{ type: "product", id: hoodie.slug, sku: hoodie.variants[0].sku }, { type: "event", id: event.slug }] }));
    expect((await mixed.json()).message).toMatch(/separately/);
  });
});

describe("live classes", () => {
  it("hides join links and recordings from people who aren't members", async () => {
    const coach = await lead();
    await CircleEvent.create({ title: "LinkedIn that gets replies", startsAt: new Date(Date.now() + DAY), hostId: coach._id, joinUrl: "https://meet.google.com/abc" });
    const free = await person({ paid: false });
    const member = await person();
    const theirs = await json(await listClasses(authed("/x", "GET", free.token)));
    expect(theirs.upcoming[0]).toMatchObject({ title: "LinkedIn that gets replies", locked: true, joinUrl: "" });
    const ours = await json(await listClasses(authed("/x", "GET", member.token)));
    expect(ours.upcoming[0].locked).toBe(false);
  });
});
