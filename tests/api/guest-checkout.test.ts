import { POST as login } from "../../src/app/api/auth/login/route";
import { POST as setupAccount } from "../../src/app/api/auth/setup-account/route";
import { POST as resendSetup } from "../../src/app/api/auth/setup-account/resend/route";
import { POST as confirmPayment } from "../../src/app/api/coach/payments/[id]/route";
import { POST as guestCheckout } from "../../src/app/api/offers/guest-checkout/route";
import { POST as verifyOffer } from "../../src/app/api/offers/verify/route";
import { getAuditCreditDeadline } from "../../src/lib/consulting";
import {
  sendAccountSetupEmail,
  sendCircleWelcomeEmail,
  sendManualPaymentRequestEmail,
  sendOfferPaymentEmail,
} from "../../src/lib/mailer";
import { initializePaystackPayment, verifyPaystackPayment } from "../../src/lib/paystack";
import { getCurrentUserDocument, requireAuthenticatedUser } from "../../src/lib/server-auth";
import { setSessionCookie } from "../../src/lib/session";
import { Engagement } from "../../src/models/Engagement";
import { Membership } from "../../src/models/Membership";
import { Order } from "../../src/models/Order";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
  getSession: jest.fn().mockResolvedValue(null),
}));

jest.mock("../../src/lib/mailer", () => ({
  sendOfferPaymentEmail: jest.fn().mockResolvedValue(undefined),
  sendCircleWelcomeEmail: jest.fn().mockResolvedValue(undefined),
  sendAccountSetupEmail: jest.fn().mockResolvedValue(undefined),
  sendManualPaymentRequestEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../src/lib/server-auth", () => ({
  ...jest.requireActual("../../src/lib/server-auth"),
  requireAuthenticatedUser: jest.fn(),
  getCurrentUserDocument: jest.fn(),
}));

jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  initializePaystackPayment: jest.fn(),
  verifyPaystackPayment: jest.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;
const initMock = jest.mocked(initializePaystackPayment);
const verifyMock = jest.mocked(verifyPaystackPayment);
const params = (id: string) => ({ params: Promise.resolve({ id }) });

const guest = { firstName: "Ada", lastName: "Obi", email: "Ada@Example.com", phone: "+2348012345678" };

async function checkoutAsGuest(body: Record<string, unknown>, country?: string) {
  const request = jsonRequest("/api/offers/guest-checkout", "POST", { ...guest, ...body });
  if (country) request.headers.set("x-vercel-ip-country", country);
  const response = await guestCheckout(request);
  return { response, body: await response.json() };
}

function successfulTransaction(order: { reference: string; amount: number; _id: unknown; currency?: string }) {
  return {
    status: "success",
    amount: Math.round(order.amount * 100),
    requested_amount: Math.round(order.amount * 100),
    currency: order.currency ?? "NGN",
    reference: order.reference,
    paid_at: new Date().toISOString(),
    metadata: { kind: "offer", orderId: String(order._id) },
  };
}

/** The token Paystack sends the guest back with, taken from the callback URL we gave it. */
function callbackToken() {
  const callbackUrl = new URL(initMock.mock.calls.at(-1)![0].callbackUrl);
  return callbackUrl.searchParams.get("token")!;
}

/** Setup link from the last payment email. */
function setupTokenFrom(mock: jest.Mock) {
  const setupUrl = mock.mock.calls.at(-1)![0].setupUrl as string;
  return new URL(setupUrl).searchParams.get("token")!;
}

async function leadCoach() {
  const coach = await User.create({
    role: "coach",
    firstName: "Precious",
    lastName: "Evans",
    email: "lead@example.com",
    passwordHash: "x",
    emailVerified: true,
    isLeadCoach: true,
    coachActive: true,
  });
  jest.mocked(getCurrentUserDocument).mockResolvedValue(coach as never);
  jest.mocked(requireAuthenticatedUser).mockResolvedValue(coach as never);
  return coach;
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_guest";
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

describe("checking out without an account", () => {
  it("creates an account with no usable password and starts a Paystack payment for the audit", async () => {
    const { response, body } = await checkoutAsGuest({ offer: "audit" });

    expect(response.status).toBe(200);
    expect(body.data.authorizationUrl).toContain("OT-AUD-");
    const user = await User.findOne({ email: "ada@example.com" });
    expect(user).toMatchObject({ firstName: "Ada", needsPasswordSetup: true, emailVerified: false, track: "consulting" });
    expect(await Order.findOne({ userId: user!._id })).toMatchObject({ offer: "audit", amount: 17000, method: "paystack" });
    expect(initMock.mock.calls[0][0].callbackUrl).toMatch(/\/checkout\/complete\?reference=OT-AUD-.+&token=.+/);
  });

  it("asks people who already have an account to log in instead", async () => {
    await createStudent({ email: "ada@example.com" });
    const { response, body } = await checkoutAsGuest({ offer: "audit" });

    expect(response.status).toBe(409);
    expect(body.details.code).toBe("account_exists");
    expect(initMock).not.toHaveBeenCalled();
  });

  it("rejects missing details", async () => {
    const { response } = await checkoutAsGuest({ offer: "audit", phone: "" });
    expect(response.status).toBe(400);
  });

  it("only offers manual payment for Brand Build", async () => {
    const { response } = await checkoutAsGuest({ offer: "audit", method: "manual" });
    expect(response.status).toBe(400);
  });

  it("confirms the payment from the callback page with the private token, then emails the setup link", async () => {
    await checkoutAsGuest({ offer: "audit" });
    const order = (await Order.findOne({ offer: "audit" }))!;
    verifyMock.mockResolvedValue(successfulTransaction(order) as never);

    const wrongToken = await verifyOffer(jsonRequest("/api/offers/verify", "POST", { reference: order.reference, token: "guess" }));
    expect(wrongToken.status).toBe(404);

    const verified = await verifyOffer(
      jsonRequest("/api/offers/verify", "POST", { reference: order.reference, token: callbackToken() })
    );
    const result = await verified.json();
    expect(verified.status).toBe(200);
    expect(result.data).toMatchObject({ paid: true, needsPasswordSetup: true, email: "ada@example.com" });
    // A Brand Sprint has no session to book: the team adds them to the next cohort.
    expect(result.data.engagement).toMatchObject({ sprint: true, bookingUrl: null });

    const email = jest.mocked(sendOfferPaymentEmail).mock.calls[0][0];
    expect(email).toMatchObject({ sprint: true, bookingUrl: null });
    expect(email.setupUrl).toMatch(/\/setup-account\?token=/);
    expect(email.sessionCount).toBe(1);
  });

  it("lets the guest set a password from the emailed link, once", async () => {
    await checkoutAsGuest({ offer: "audit" });
    const order = (await Order.findOne({ offer: "audit" }))!;
    verifyMock.mockResolvedValue(successfulTransaction(order) as never);
    await verifyOffer(jsonRequest("/api/offers/verify", "POST", { reference: order.reference, token: callbackToken() }));
    const token = setupTokenFrom(jest.mocked(sendOfferPaymentEmail));

    // Before setup, logging in points them to the setup link.
    const blocked = await login(jsonRequest("/api/auth/login", "POST", { email: "ada@example.com", password: "anything1" }));
    expect(blocked.status).toBe(403);
    expect((await blocked.json()).details.setupRequired).toBe(true);

    const tooShort = await setupAccount(jsonRequest("/api/auth/setup-account", "POST", { token, password: "short" }));
    expect(tooShort.status).toBe(400);

    const done = await setupAccount(jsonRequest("/api/auth/setup-account", "POST", { token, password: "MyNewPass123" }));
    expect(done.status).toBe(200);
    expect(jest.mocked(setSessionCookie)).toHaveBeenCalled();
    expect(await User.findOne({ email: "ada@example.com" })).toMatchObject({ needsPasswordSetup: false, emailVerified: true });

    const reused = await setupAccount(jsonRequest("/api/auth/setup-account", "POST", { token, password: "Another123" }));
    expect(reused.status).toBe(400);

    const loggedIn = await login(jsonRequest("/api/auth/login", "POST", { email: "ada@example.com", password: "MyNewPass123" }));
    expect(loggedIn.status).toBe(200);
  });

  it("emails a fresh setup link on request, without revealing who has an account", async () => {
    await checkoutAsGuest({ offer: "growth_circle" });

    const known = await resendSetup(jsonRequest("/x", "POST", { email: "ada@example.com" }));
    const unknown = await resendSetup(jsonRequest("/x", "POST", { email: "nobody@example.com" }));
    expect(await known.json()).toEqual(await unknown.json());
    expect(sendAccountSetupEmail).toHaveBeenCalledTimes(1);
  });

  it("welcomes a guest Growth Circle member with the setup link", async () => {
    await checkoutAsGuest({ offer: "growth_circle" });
    const order = (await Order.findOne({ offer: "growth_circle" }))!;
    expect(order.amount).toBe(4800);
    verifyMock.mockResolvedValue(successfulTransaction(order) as never);

    const verified = await verifyOffer(
      jsonRequest("/api/offers/verify", "POST", { reference: order.reference, token: callbackToken() })
    );
    expect(verified.status).toBe(200);
    expect(await Membership.findOne({ userId: order.userId })).toBeTruthy();
    expect(jest.mocked(sendCircleWelcomeEmail).mock.calls[0][0].setupUrl).toMatch(/\/setup-account\?token=/);
  });
});

describe("paying in US dollars", () => {
  it("charges visitors from dollar countries in USD on Paystack", async () => {
    const audit = await checkoutAsGuest({ offer: "audit" }, "US");
    expect(audit.response.status).toBe(200);
    expect(audit.body.data).toMatchObject({ amount: 12, currency: "USD" });
    expect(initMock.mock.calls.at(-1)![0]).toMatchObject({ amount: 12, currency: "USD" });
    expect(await Order.findOne({ offer: "audit" })).toMatchObject({ amount: 12, currency: "USD" });

    await checkoutAsGuest({ offer: "growth_circle" }, "EC");
    expect(initMock.mock.calls.at(-1)![0]).toMatchObject({ amount: 3, currency: "USD" });
  });

  it("keeps everyone else in naira", async () => {
    await checkoutAsGuest({ offer: "audit" }, "GH");
    expect(initMock.mock.calls.at(-1)![0]).toMatchObject({ amount: 17000, currency: "NGN" });
  });

  it("splits a dollar Brand Build into two payments of $62", async () => {
    await checkoutAsGuest({ offer: "brand_build", plan: "instalments" }, "US");
    const order = (await Order.findOne({ offer: "brand_build" }))!;
    expect(order).toMatchObject({ amount: 62, currency: "USD", instalmentNumber: 1 });
    expect(await Engagement.findById(order.engagementId)).toMatchObject({ currency: "USD", totalPrice: 124, instalmentCount: 2, totalWeeks: 6 });

    const full = await checkoutAsGuest({ offer: "brand_build", plan: "full" }, "US");
    expect(full.body.data).toMatchObject({ amount: 119, currency: "USD" });
  });

  it("only accepts the payment in the currency it was priced in", async () => {
    await checkoutAsGuest({ offer: "audit" }, "US");
    const order = (await Order.findOne({ offer: "audit" }))!;

    verifyMock.mockResolvedValue({ ...successfulTransaction(order), currency: "NGN" } as never);
    await verifyOffer(jsonRequest("/api/offers/verify", "POST", { reference: order.reference, token: callbackToken() }));
    expect(await Order.findById(order._id)).toMatchObject({ status: "pending" });

    verifyMock.mockResolvedValue(successfulTransaction(order) as never);
    const verified = await verifyOffer(
      jsonRequest("/api/offers/verify", "POST", { reference: order.reference, token: callbackToken() })
    );
    expect((await verified.json()).data).toMatchObject({ paid: true });
    expect(await Engagement.findById(order.engagementId)).toMatchObject({ currency: "USD", amountPaid: 12 });
    expect(jest.mocked(sendOfferPaymentEmail).mock.calls[0][0]).toMatchObject({ amount: 12, currency: "USD" });
  });

  it("does not offer manual (naira bank transfer) payment in dollars", async () => {
    const { response, body } = await checkoutAsGuest({ offer: "brand_build", method: "manual" }, "US");
    expect(response.status).toBe(400);
    expect(body.message).toMatch(/naira/);
  });
});

describe("paying manually for Brand Build", () => {
  it("records a pending manual order, tells the team and returns a WhatsApp link", async () => {
    const { response, body } = await checkoutAsGuest({ offer: "brand_build", plan: "instalments", method: "manual" });

    expect(response.status).toBe(200);
    expect(body.data.whatsappUrl).toMatch(/^https:\/\/wa\.me\/2349049618956\?text=/);
    expect(decodeURIComponent(body.data.whatsappUrl)).toContain("first of two instalments, ₦90,000");
    expect(await Order.findOne({ offer: "brand_build" })).toMatchObject({ method: "manual", status: "pending", amount: 90000 });
    expect(sendManualPaymentRequestEmail).toHaveBeenCalledTimes(1);
    expect(initMock).not.toHaveBeenCalled();
  });

  it("unlocks the programme once the lead coach confirms the transfer, exactly once", async () => {
    await checkoutAsGuest({ offer: "brand_build", plan: "full", method: "manual" });
    const order = (await Order.findOne({ offer: "brand_build" }))!;
    const coach = await leadCoach();

    const first = await confirmPayment(jsonRequest("/x", "POST", { action: "confirm" }), params(String(order._id)));
    expect(first.status).toBe(200);
    const again = await confirmPayment(jsonRequest("/x", "POST", { action: "confirm" }), params(String(order._id)));
    expect(again.status).toBe(409);

    expect(await Order.findById(order._id)).toMatchObject({ status: "paid", confirmedBy: coach._id });
    expect(await Engagement.findById(order.engagementId)).toMatchObject({ status: "awaiting_booking", amountPaid: 173000 });
    expect(sendOfferPaymentEmail).toHaveBeenCalledTimes(1);
    expect(jest.mocked(sendOfferPaymentEmail).mock.calls[0][0].setupUrl).toMatch(/\/setup-account\?token=/);
  });

  it("lets the lead coach dismiss a request nobody paid", async () => {
    await checkoutAsGuest({ offer: "brand_build", method: "manual" });
    const order = (await Order.findOne({ offer: "brand_build" }))!;
    await leadCoach();

    const response = await confirmPayment(jsonRequest("/x", "POST", { action: "dismiss" }), params(String(order._id)));
    expect(response.status).toBe(200);
    expect((await Order.findById(order._id))!.status).toBe("failed");
  });

  it("doesn't let other coaches confirm payments", async () => {
    await checkoutAsGuest({ offer: "brand_build", method: "manual" });
    const order = (await Order.findOne({ offer: "brand_build" }))!;
    const coach = await User.create({
      role: "coach",
      firstName: "Other",
      lastName: "Coach",
      email: "coach2@example.com",
      passwordHash: "x",
      coachActive: true,
    });
    jest.mocked(getCurrentUserDocument).mockResolvedValue(coach as never);
    jest.mocked(requireAuthenticatedUser).mockResolvedValue(coach as never);

    const response = await confirmPayment(jsonRequest("/x", "POST", { action: "confirm" }), params(String(order._id)));
    expect(response.status).toBe(403);
    expect((await Order.findById(order._id))!.status).toBe("pending");
  });
});

describe("the audit credit window", () => {
  it("runs for 14 days from the first audit session, even when the audit is completed later", () => {
    const first = new Date(Date.now() - 10 * DAY);
    const audit = {
      _id: "a",
      offer: "audit",
      status: "completed",
      paidAt: new Date(Date.now() - 12 * DAY),
      completedAt: new Date(Date.now() - 2 * DAY),
      sessions: [
        { startsAt: first, status: "scheduled" },
        { startsAt: new Date(Date.now() - 3 * DAY), status: "scheduled" },
      ],
    };
    expect(getAuditCreditDeadline(audit)!.getTime()).toBe(first.getTime() + 14 * DAY);
  });
});
