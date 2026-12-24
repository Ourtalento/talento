import { createHmac } from "crypto";
import { after } from "next/server";
import { POST as register } from "../../src/app/api/auth/register/route";
import { POST as verifyEmail } from "../../src/app/api/auth/verify-email/route";
import { POST as calWebhook } from "../../src/app/api/cal/webhook/route";
import { POST as checkout } from "../../src/app/api/offers/checkout/route";
import { POST as verifyOffer } from "../../src/app/api/offers/verify/route";
import { POST as paystackWebhook } from "../../src/app/api/paystack/webhook/route";
import { quoteCheckout } from "../../src/lib/consulting";
import { sendOfferPaymentEmail } from "../../src/lib/mailer";
import { getBrandBuildPhase, isWeekLocked, phaseLabel, programmeWeeks } from "../../src/lib/offers";
import { hashToken } from "../../src/lib/otp";
import { initializePaystackPayment, verifyPaystackPayment } from "../../src/lib/paystack";
import { requireAuthenticatedUser } from "../../src/lib/server-auth";
import { getSession } from "../../src/lib/session";
import { Engagement } from "../../src/models/Engagement";
import { Order } from "../../src/models/Order";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  after: jest.fn(),
}));

jest.mock("../../src/lib/session", () => ({
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
  getSession: jest.fn().mockResolvedValue(null),
}));

jest.mock("../../src/lib/mailer", () => ({
  sendOfferPaymentEmail: jest.fn().mockResolvedValue(undefined),
  sendVerificationOtpEmail: jest.fn().mockResolvedValue(undefined),
  sendSignupWelcomeEmail: jest.fn().mockResolvedValue(undefined),
  sendPaymentConfirmationEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../src/lib/server-auth", () => ({
  ...jest.requireActual("../../src/lib/server-auth"),
  requireAuthenticatedUser: jest.fn(),
}));

jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  initializePaystackPayment: jest.fn(),
  verifyPaystackPayment: jest.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;
const afterMock = jest.mocked(after);
const emailMock = jest.mocked(sendOfferPaymentEmail);
const authMock = jest.mocked(requireAuthenticatedUser);
const initMock = jest.mocked(initializePaystackPayment);
const verifyMock = jest.mocked(verifyPaystackPayment);

/** Run work the webhook deferred with after(). */
async function runDeferred() {
  for (const call of afterMock.mock.calls) {
    const task = call[0];
    if (typeof task === "function") await task();
  }
  afterMock.mockClear();
}

function signedPaystack(data: unknown) {
  const body = JSON.stringify({ event: "charge.success", data });
  const signature = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!).update(body).digest("hex");
  return new Request("http://localhost/api/paystack/webhook", {
    method: "POST",
    headers: { "x-paystack-signature": signature },
    body,
  });
}

function signedCal(body: unknown, secret = process.env.CAL_WEBHOOK_SECRET!) {
  const raw = JSON.stringify(body);
  const signature = createHmac("sha256", secret).update(raw).digest("hex");
  return new Request("http://localhost/api/cal/webhook", {
    method: "POST",
    headers: { "x-cal-signature-256": signature },
    body: raw,
  });
}

function successfulTransaction(order: { reference: string; amount: number; _id: unknown }, overrides = {}) {
  return {
    status: "success",
    amount: order.amount * 100,
    requested_amount: order.amount * 100,
    currency: "NGN",
    reference: order.reference,
    paid_at: new Date().toISOString(),
    metadata: { kind: "offer", orderId: String(order._id) },
    customer: { email: "client@example.com" },
    ...overrides,
  };
}

async function signedInClient(overrides: Record<string, unknown> = {}) {
  const user = await createStudent({ emailVerified: true, track: "consulting", ...overrides });
  authMock.mockResolvedValue(user);
  jest.mocked(getSession).mockResolvedValue({ userId: String(user._id), role: "student" } as never);
  return user;
}

async function startCheckout(offer: string, plan = "full") {
  const response = await checkout(jsonRequest("/api/offers/checkout", "POST", { offer, plan }));
  const body = await response.json();
  return { response, body };
}

/** A paid audit whose session happened `daysAgo` days ago. */
async function pastAudit(userId: string, daysAgo: number, extra: Record<string, unknown> = {}) {
  const at = new Date(Date.now() - daysAgo * DAY);
  return Engagement.create({
    userId,
    offer: "audit",
    status: "completed",
    totalPrice: 24700,
    amountPaid: 24700,
    instalmentsPaid: 1,
    paidAt: new Date(at.getTime() - DAY),
    completedAt: at,
    ...extra,
  });
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_offers";
  process.env.CAL_WEBHOOK_SECRET = "cal-secret";
});

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
  initMock.mockImplementation(async ({ reference }) => ({
    authorization_url: `https://checkout.paystack.com/${reference}`,
    access_code: "code",
    reference,
  }));
});

afterAll(disconnectDatabase);

describe("pricing and the audit credit", () => {
  it("charges full price when there is no audit", async () => {
    const user = await signedInClient();
    const audit = await quoteCheckout({ userId: user.id, offer: "audit", plan: "full" });
    const full = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    const split = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "instalments" });

    expect(audit).toMatchObject({ ok: true, amount: 17000 });
    expect(full).toMatchObject({ ok: true, amount: 173000, credit: 0, totalPrice: 173000 });
    expect(split).toMatchObject({ ok: true, amount: 90000, credit: 0, totalPrice: 180000 });
  });

  it("still credits an old Brand Audit's full fee within 14 days of the audit", async () => {
    const user = await signedInClient();
    await pastAudit(user.id, 10);

    const full = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    const split = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "instalments" });

    expect(full).toMatchObject({ ok: true, credit: 24700, amount: 148300 });
    expect(split).toMatchObject({ ok: true, credit: 24700, amount: 65300 });
  });

  it("prices in dollars for dollar-country buyers, and keeps an audit credit in its own currency", async () => {
    const user = await signedInClient();
    const audit = await quoteCheckout({ userId: user.id, offer: "audit", plan: "full", currency: "USD" });
    const circle = await quoteCheckout({ userId: user.id, offer: "growth_circle", plan: "full", currency: "USD" });
    expect(audit).toMatchObject({ ok: true, currency: "USD", amount: 12 });
    expect(circle).toMatchObject({ ok: true, currency: "USD", amount: 3 });

    // A naira audit credit is paid back in naira, even when buying from a dollar country.
    await pastAudit(user.id, 10);
    const full = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full", currency: "USD" });
    expect(full).toMatchObject({ ok: true, currency: "NGN", credit: 24700, amount: 148300 });
  });

  it("credits a dollar audit against a dollar Brand Build", async () => {
    const user = await signedInClient();
    const audit = await pastAudit(user.id, 10);
    await Engagement.updateOne({ _id: audit._id }, { $set: { currency: "USD", totalPrice: 12, amountPaid: 12 } });
    const full = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    const split = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "instalments" });
    expect(full).toMatchObject({ ok: true, currency: "USD", credit: 12, amount: 107, totalPrice: 119 });
    expect(split).toMatchObject({ ok: true, currency: "USD", credit: 12, amount: 50, totalPrice: 124 });
  });

  it("keeps the credit open while the audit session hasn't happened yet", async () => {
    const user = await signedInClient();
    await Engagement.create({
      userId: user.id,
      offer: "audit",
      status: "booked",
      totalPrice: 24700,
      amountPaid: 24700,
      paidAt: new Date(Date.now() - 30 * DAY),
      sessions: [{ calBookingUid: "future", startsAt: new Date(Date.now() + 2 * DAY) }],
    });

    const quote = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    expect(quote).toMatchObject({ ok: true, credit: 24700 });
  });

  it("does not credit an audit older than 14 days, or one already used", async () => {
    const user = await signedInClient();
    await pastAudit(user.id, 15);
    await pastAudit(user.id, 3, { creditRedeemedBy: user._id });

    const quote = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    expect(quote).toMatchObject({ ok: true, credit: 0, amount: 173000 });
  });

  it("gives Brand Sprint graduates ₦20,000 off Brand Build, with no deadline, once", async () => {
    const user = await signedInClient();
    const sprint = await pastAudit(user.id, 60, { sprint: true, totalPrice: 17000, amountPaid: 17000 });

    const full = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    const split = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "instalments" });
    expect(full).toMatchObject({ ok: true, credit: 20000, amount: 153000, totalPrice: 173000, creditSourceEngagementId: String(sprint._id), creditDeadline: null });
    expect(split).toMatchObject({ ok: true, credit: 20000, amount: 70000, totalPrice: 180000 });

    await Engagement.updateOne({ _id: sprint._id }, { $set: { creditRedeemedBy: user._id } });
    expect(await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" })).toMatchObject({ credit: 0, amount: 173000 });
  });

  it("gives a dollar Brand Sprint $14 off a dollar Brand Build", async () => {
    const user = await signedInClient();
    await pastAudit(user.id, 5, { sprint: true, currency: "USD", totalPrice: 12, amountPaid: 12 });
    const full = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full", currency: "USD" });
    expect(full).toMatchObject({ ok: true, currency: "USD", credit: 14, amount: 105, totalPrice: 119 });
  });

  it("does not sell a second audit while one is in progress", async () => {
    const user = await signedInClient();
    await pastAudit(user.id, 1, { status: "booked", completedAt: null });

    const { response } = await startCheckout("audit");
    expect(response.status).toBe(409);
  });
});

describe("checkout", () => {
  it("creates a pending order at the server's price and tags it for the webhook", async () => {
    const user = await signedInClient();
    await pastAudit(user.id, 2);

    const { response, body } = await startCheckout("brand_build", "full");
    expect(response.status).toBe(200);
    expect(body.data.amount).toBe(148300);

    const order = await Order.findOne({ userId: user.id });
    expect(order).toMatchObject({ amount: 148300, creditApplied: 24700, status: "pending" });
    expect(initMock).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 148300,
        currency: "NGN",
        reference: order!.reference,
        metadata: expect.objectContaining({ kind: "offer", orderId: String(order!._id) }),
      })
    );
  });

  it("requires a verified email", async () => {
    await signedInClient({ emailVerified: false });
    const { response } = await startCheckout("audit");
    expect(response.status).toBe(403);
    expect(initMock).not.toHaveBeenCalled();
  });
});

describe("paying for an offer", () => {
  it("applies a payment once when both the webhook and the callback report it", async () => {
    const user = await signedInClient();
    await startCheckout("audit");
    const order = (await Order.findOne({ userId: user.id }))!;
    const tx = successfulTransaction(order);

    expect((await paystackWebhook(signedPaystack(tx))).status).toBe(200);
    await runDeferred();
    verifyMock.mockResolvedValue(tx as never);
    expect((await verifyOffer(jsonRequest("/api/offers/verify", "POST", { reference: order.reference }))).status).toBe(200);
    await paystackWebhook(signedPaystack(tx));
    await runDeferred();

    const engagement = await Engagement.findById(order.engagementId);
    expect(engagement).toMatchObject({ sprint: true, amountPaid: 17000, instalmentsPaid: 1 });
    expect(emailMock).toHaveBeenCalledTimes(1);
    // A Brand Sprint has no session to book: the team adds them to the next cohort.
    expect(emailMock.mock.calls[0][0]).toMatchObject({ offerName: "Brand Sprint", sprint: true, bookingUrl: null });

    // A consulting purchase never touches community membership access.
    const saved = await User.findById(user.id);
    expect(saved).toMatchObject({ paymentStatus: false, track: "consulting" });
  });

  it("rejects a payment for the wrong amount", async () => {
    const user = await signedInClient();
    await startCheckout("audit");
    const order = (await Order.findOne({ userId: user.id }))!;

    const response = await paystackWebhook(
      signedPaystack(successfulTransaction(order, { amount: 100000, requested_amount: 100000 }))
    );

    expect(response.status).toBe(400);
    expect((await Order.findById(order._id))!.status).toBe("pending");
    expect((await Engagement.findById(order.engagementId))!.status).toBe("awaiting_payment");
  });

  it("redeems the audit credit on payment so it can't be used twice", async () => {
    const user = await signedInClient();
    const audit = await pastAudit(user.id, 2);
    await startCheckout("brand_build", "full");
    const order = (await Order.findOne({ userId: user.id }))!;

    await paystackWebhook(signedPaystack(successfulTransaction(order)));

    const brandBuild = await Engagement.findById(order.engagementId);
    expect(brandBuild).toMatchObject({ creditApplied: 24700, amountPaid: 148300, growthCircleMonthsIncluded: 3, totalWeeks: 6 });
    expect(String((await Engagement.findById(audit._id))!.creditRedeemedBy)).toBe(String(brandBuild!._id));
  });

  it("takes Brand Build in two instalments of ₦90,000, the second due before week 4", async () => {
    const user = await signedInClient();
    await startCheckout("brand_build", "instalments");
    const first = (await Order.findOne({ userId: user.id }))!;
    expect(first.amount).toBe(90000);
    await paystackWebhook(signedPaystack(successfulTransaction(first)));

    let engagement = (await Engagement.findById(first.engagementId))!;
    expect(engagement).toMatchObject({ instalmentsPaid: 1, instalmentCount: 2, totalWeeks: 6 });
    const due = engagement.nextInstalmentDueAt!.getTime();
    expect(due).toBeGreaterThan(Date.now() + 20 * DAY);
    expect(due).toBeLessThan(Date.now() + 22 * DAY);

    const quote = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "full" });
    expect(quote).toMatchObject({ ok: true, instalmentNumber: 2, amount: 90000 });
    await startCheckout("brand_build", "instalments");
    const second = (await Order.findOne({ userId: user.id, instalmentNumber: 2 }))!;
    await paystackWebhook(signedPaystack(successfulTransaction(second)));

    engagement = (await Engagement.findById(first.engagementId))!;
    expect(engagement).toMatchObject({ instalmentsPaid: 2, amountPaid: 180000, nextInstalmentDueAt: null });
    const again = await startCheckout("brand_build", "instalments");
    expect(again.response.status).toBe(409);
  });

  it("keeps Brand Builds bought on the old two-payment plan at two payments", async () => {
    const user = await signedInClient();
    // Bought before monthly payments: no instalmentCount, ₦190,000 in two.
    const legacy = await Engagement.create({
      userId: user.id,
      offer: "brand_build",
      plan: "instalments",
      status: "in_progress",
      totalPrice: 190000,
      amountPaid: 95000,
      instalmentsPaid: 1,
      paidAt: new Date(),
    });

    const quote = await quoteCheckout({ userId: user.id, offer: "brand_build", plan: "instalments" });
    expect(quote).toMatchObject({ ok: true, instalmentNumber: 2, amount: 95000, totalPrice: 190000 });

    await startCheckout("brand_build", "instalments");
    const order = (await Order.findOne({ userId: user.id, instalmentNumber: 2 }))!;
    await paystackWebhook(signedPaystack(successfulTransaction(order)));
    expect(await Engagement.findById(legacy._id)).toMatchObject({ instalmentsPaid: 2, amountPaid: 190000, nextInstalmentDueAt: null });
  });
});

describe("six-week Brand Build", () => {
  it("unlocks weeks 1 to 3 with the first payment and weeks 4 to 6 with the second", () => {
    const build = { plan: "instalments", instalmentCount: 2, totalWeeks: 6, instalmentsPaid: 1 };
    expect([1, 2, 3].map((week) => isWeekLocked(build, week))).toEqual([false, false, false]);
    expect([4, 5, 6].map((week) => isWeekLocked(build, week))).toEqual([true, true, true]);
    expect(isWeekLocked({ ...build, instalmentsPaid: 2 }, 6)).toBe(false);
    expect(isWeekLocked({ plan: "full", totalWeeks: 6, instalmentsPaid: 1 }, 6)).toBe(false);
  });

  it("keeps the old three-month programme on months and three payments", () => {
    const legacy = { plan: "instalments", instalmentCount: 3, totalWeeks: null, instalmentsPaid: 1 };
    expect(programmeWeeks(legacy)).toBe(12);
    expect(isWeekLocked(legacy, 4)).toBe(false);
    expect(isWeekLocked(legacy, 5)).toBe(true);
    expect(phaseLabel(2, legacy)).toBe("Month 2");
    expect(phaseLabel(2, { totalWeeks: 6 })).toBe("Weeks 3–4");
    expect(getBrandBuildPhase(5, { totalWeeks: 6 })).toBe(3);
  });
});

describe("cal.com bookings", () => {
  async function paidAudit() {
    const user = await createStudent({ email: "client@example.com", track: "consulting" });
    const engagement = await Engagement.create({
      userId: user.id,
      offer: "audit",
      status: "awaiting_booking",
      totalPrice: 24700,
      amountPaid: 24700,
      paidAt: new Date(),
    });
    return { user, engagement };
  }

  function booking(trigger: string, payload: Record<string, unknown>) {
    return { triggerEvent: trigger, payload };
  }

  it("rejects unsigned requests", async () => {
    const response = await calWebhook(signedCal(booking("BOOKING_CREATED", { uid: "x" }), "wrong-secret"));
    expect(response.status).toBe(401);
  });

  it("records, reschedules and cancels a session", async () => {
    const { engagement } = await paidAudit();
    const start = new Date(Date.now() + 3 * DAY);

    await calWebhook(
      signedCal(
        booking("BOOKING_CREATED", {
          uid: "b1",
          title: "Brand Clarity Audit",
          startTime: start.toISOString(),
          endTime: new Date(start.getTime() + 3600000).toISOString(),
          metadata: { engagementId: String(engagement._id) },
          videoCallData: { url: "https://meet.example.com/abc" },
        })
      )
    );
    let saved = (await Engagement.findById(engagement._id))!;
    expect(saved.status).toBe("booked");
    expect(saved.sessions[0]).toMatchObject({ calBookingUid: "b1", meetingUrl: "https://meet.example.com/abc" });

    const later = new Date(start.getTime() + DAY);
    await calWebhook(
      signedCal(booking("BOOKING_RESCHEDULED", { uid: "b2", rescheduleUid: "b1", startTime: later.toISOString() }))
    );
    saved = (await Engagement.findById(engagement._id))!;
    expect(saved.sessions).toHaveLength(1);
    expect(saved.sessions[0]).toMatchObject({ calBookingUid: "b2", startsAt: later });

    await calWebhook(signedCal(booking("BOOKING_CANCELLED", { uid: "b2" })));
    saved = (await Engagement.findById(engagement._id))!;
    expect(saved.status).toBe("awaiting_booking");
    expect(saved.sessions[0].status).toBe("cancelled");
  });

  it("matches a booking by attendee email when it isn't tagged", async () => {
    const { engagement } = await paidAudit();
    await calWebhook(
      signedCal(
        booking("BOOKING_CREATED", {
          uid: "b9",
          startTime: new Date(Date.now() + DAY).toISOString(),
          attendees: [{ email: "Client@Example.com" }],
        })
      )
    );
    expect((await Engagement.findById(engagement._id))!.status).toBe("booked");
  });

  it("ignores bookings for unpaid engagements", async () => {
    const user = await createStudent();
    const unpaid = await Engagement.create({ userId: user.id, offer: "audit", totalPrice: 24700 });

    const response = await calWebhook(
      signedCal(
        booking("BOOKING_CREATED", {
          uid: "b3",
          startTime: new Date().toISOString(),
          metadata: { engagementId: String(unpaid._id) },
        })
      )
    );

    expect(response.status).toBe(200);
    expect((await Engagement.findById(unpaid._id))!.sessions).toHaveLength(0);
  });
});

describe("signing up for an offer", () => {
  it("creates a consulting account and resumes checkout after email verification", async () => {
    const response = await register(
      jsonRequest("/api/auth/register", "POST", {
        firstName: "Ada",
        lastName: "Obi",
        email: "ada@example.com",
        password: "correct-horse",
        phone: "+2348012345678",
        country: "NG",
        offer: "brand_build",
        offerPlan: "instalments",
      })
    );
    expect(response.status).toBe(201);

    const user = (await User.findOne({ email: "ada@example.com" }))!;
    expect(user.track).toBe("consulting");
    expect(user.pendingOffer).toMatchObject({ offer: "brand_build", plan: "instalments" });

    await User.updateOne(
      { _id: user._id },
      { verificationOtp: { codeHash: hashToken("123456"), expiresAt: new Date(Date.now() + DAY) } }
    );
    const verified = await verifyEmail(
      jsonRequest("/api/auth/verify-email", "POST", { email: "ada@example.com", otp: "123456" })
    );
    const body = await verified.json();
    expect(body.data.redirectTo).toBe("/checkout?offer=brand_build&plan=instalments");
  });

  it("still requires the full form for community signups", async () => {
    const response = await register(
      jsonRequest("/api/auth/register", "POST", {
        firstName: "Ada",
        lastName: "Obi",
        email: "ada2@example.com",
        password: "correct-horse",
        phone: "+2348012345678",
        country: "NG",
      })
    );
    expect(response.status).toBe(400);
  });
});
