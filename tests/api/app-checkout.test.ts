import { POST as checkout } from "../../src/app/api/app/v1/checkout/route";
import { GET as checkoutReturn } from "../../src/app/api/app/v1/checkout/return/route";
import { GET as getOrder } from "../../src/app/api/app/v1/orders/[reference]/route";
import { GET as listOrders } from "../../src/app/api/app/v1/orders/route";
import { GET as pricing } from "../../src/app/api/app/v1/pricing/route";
import { applyOfferPayment } from "../../src/lib/consulting";
import { issueAppTokens } from "../../src/lib/app-auth";
import { runConsultingReminders } from "../../src/lib/consulting-emails";
import { initializePaystackPayment, verifyPaystackPayment } from "../../src/lib/paystack";
import { DeviceToken } from "../../src/models/DeviceToken";
import { Membership } from "../../src/models/Membership";
import { Order } from "../../src/models/Order";
import { createStudent, disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/session", () => ({
  getSession: jest.fn().mockResolvedValue(null),
  setSessionCookie: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/mailer", () => ({
  sendOfferPaymentEmail: jest.fn().mockResolvedValue(undefined),
  sendCircleWelcomeEmail: jest.fn().mockResolvedValue(undefined),
  sendCircleRenewalReminderEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  initializePaystackPayment: jest.fn(),
  verifyPaystackPayment: jest.fn(),
}));

const initMock = jest.mocked(initializePaystackPayment);
const verifyMock = jest.mocked(verifyPaystackPayment);
const DAY = 24 * 60 * 60 * 1000;
const fetchMock = jest.fn();

function authed(url: string, method: string, token: string, body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function member(overrides: Record<string, unknown> = {}) {
  const user = await createStudent({ emailVerified: true, track: "consulting", ...overrides });
  const { accessToken } = await issueAppTokens(user.toObject());
  return { user, token: accessToken };
}

function paidTransaction(reference: string, amount = 4800, currency = "NGN") {
  return {
    status: "success",
    amount: amount * 100,
    currency,
    reference,
    paid_at: new Date().toISOString(),
    metadata: { kind: "offer" },
  } as Awaited<ReturnType<typeof verifyPaystackPayment>>;
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_app";
  global.fetch = fetchMock as unknown as typeof fetch;
});

beforeEach(async () => {
  await resetDatabase();
  initMock.mockReset().mockResolvedValue({
    authorization_url: "https://checkout.paystack.com/abc",
    access_code: "abc",
    reference: "ignored",
  });
  verifyMock.mockReset();
  fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify({ data: [{ status: "ok" }] })));
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("app checkout", () => {
  it("starts a ₦4,800 Growth Circle payment priced on the server and returns the Paystack link", async () => {
    const { user, token } = await member();
    const res = await checkout(
      authed("/api/app/v1/checkout", "POST", token, { offer: "growth_circle", amount: 1, returnUrl: "exp://192.168.0.2:8081/--/payment-complete" })
    );
    expect(res.status).toBe(201);
    const { data } = await res.json();

    expect(data.authorizationUrl).toBe("https://checkout.paystack.com/abc");
    expect(data.order).toMatchObject({ type: "membership", amount: 4800, currency: "NGN", status: "pending" });

    const call = initMock.mock.calls[0][0];
    expect(call).toMatchObject({ email: user.email, amount: 4800, currency: "NGN" });
    expect(call.metadata).toMatchObject({ kind: "offer", offer: "growth_circle", source: "app" });
    const callback = new URL(call.callbackUrl);
    expect(callback.pathname).toBe("/api/app/v1/checkout/return");
    expect(callback.searchParams.get("app")).toBe("exp://192.168.0.2:8081/--/payment-complete");
    expect(await Order.countDocuments({ userId: user._id, status: "pending" })).toBe(1);
  });

  it("charges dollar countries in dollars and never lets the app pick another website to return to", async () => {
    const { token } = await member({ country: "United States" });
    await checkout(authed("/api/app/v1/checkout", "POST", token, { returnUrl: "https://evil.example/steal" }));
    const call = initMock.mock.calls[0][0];
    expect(call).toMatchObject({ amount: 3, currency: "USD" });
    expect(new URL(call.callbackUrl).searchParams.get("app")).toBe("ourtalento://payment-complete");
  });

  it("refuses unverified emails, other offers, and signed-out requests", async () => {
    const { token } = await member({ emailVerified: false });
    expect((await checkout(authed("/api/app/v1/checkout", "POST", token, {}))).status).toBe(403);

    const other = await member();
    expect((await checkout(authed("/api/app/v1/checkout", "POST", other.token, { offer: "brand_build" }))).status).toBe(400);

    const anon = new Request("http://localhost/api/app/v1/checkout", { method: "POST", body: "{}" });
    expect((await checkout(anon)).status).toBe(401);
    expect(initMock).not.toHaveBeenCalled();
  });

  it("marks the order failed when Paystack won't start the payment", async () => {
    const { user, token } = await member();
    initMock.mockRejectedValueOnce(new Error("Paystack down"));
    const res = await checkout(authed("/api/app/v1/checkout", "POST", token, {}));
    expect(res.status).toBe(502);
    expect(await Order.findOne({ userId: user._id })).toMatchObject({ status: "failed" });
  });
});

describe("yearly Growth Circle", () => {
  it("lists monthly and yearly plans, with the yearly 15% off ₦57,600", async () => {
    const { token } = await member();
    const { data } = await (await pricing(authed("/api/app/v1/pricing", "GET", token))).json();
    expect(data.plans).toHaveLength(2);
    expect(data.plans[0]).toMatchObject({ cycle: "monthly", amount: 4800, cycleMonths: 1, discountPercent: 0 });
    expect(data.plans[1]).toMatchObject({
      code: "growth_circle_yearly",
      cycle: "yearly",
      amount: 48960,
      listAmount: 57600,
      cycleMonths: 12,
      discountPercent: 15,
      formatted: "₦48,960",
      listFormatted: "₦57,600",
    });
  });

  it("charges ₦48,960 for a year and adds 12 months when paid", async () => {
    const { user, token } = await member();
    const res = await checkout(authed("/api/app/v1/checkout", "POST", token, { cycle: "yearly", amount: 1 }));
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data.order).toMatchObject({ amount: 48960, currency: "NGN" });
    expect(initMock.mock.calls[0][0]).toMatchObject({ amount: 48960 });
    expect(initMock.mock.calls[0][0].metadata).toMatchObject({ cycle: "yearly" });

    const reference = data.order.reference as string;
    verifyMock.mockResolvedValue(paidTransaction(reference, 48960));
    const paid = await (
      await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", token), { params: Promise.resolve({ reference }) })
    ).json();
    expect(paid.data.order.status).toBe("paid");
    const end = (await Membership.findOne({ userId: user._id }))?.accessEndsAt?.getTime() ?? 0;
    expect(end).toBeGreaterThan(Date.now() + 360 * DAY);
    expect(end).toBeLessThan(Date.now() + 370 * DAY);
  });

  it("charges dollar countries $30 a year, and refuses a made-up cycle", async () => {
    const { token } = await member({ country: "United States" });
    await checkout(authed("/api/app/v1/checkout", "POST", token, { cycle: "yearly" }));
    expect(initMock.mock.calls[0][0]).toMatchObject({ amount: 30, currency: "USD" });

    const res = await checkout(authed("/api/app/v1/checkout", "POST", token, { cycle: "weekly" }));
    expect(res.status).toBe(400);
  });
});

describe("after paying", () => {
  async function startPayment() {
    const m = await member();
    const { data } = await (await checkout(authed("/api/app/v1/checkout", "POST", m.token, {}))).json();
    return { ...m, reference: data.order.reference as string };
  }

  it("confirms a pending order with Paystack, adds a month and pushes to the phone, once", async () => {
    const { user, token, reference } = await startPayment();
    await DeviceToken.create({ userId: user._id, token: "ExponentPushToken[abc]", platform: "ios" });
    verifyMock.mockResolvedValue(paidTransaction(reference));

    const res = await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", token), {
      params: Promise.resolve({ reference }),
    });
    expect(res.status).toBe(200);
    const { data } = await res.json();
    expect(data.order.status).toBe("paid");
    expect(data.user.membership.status).toBe("active");

    const membership = await Membership.findOne({ userId: user._id });
    const firstEnd = membership?.accessEndsAt?.getTime() ?? 0;
    expect(firstEnd).toBeGreaterThan(Date.now() + 27 * DAY);

    const pushes = fetchMock.mock.calls.filter(([url]) => String(url).includes("exp.host"));
    expect(pushes).toHaveLength(1);
    expect(JSON.parse(pushes[0][1].body)[0]).toMatchObject({ to: "ExponentPushToken[abc]", title: "Payment received" });

    // Asking again (or the webhook arriving later) doesn't add a second month.
    await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", token), { params: Promise.resolve({ reference }) });
    expect((await Membership.findOne({ userId: user._id }))?.accessEndsAt?.getTime()).toBe(firstEnd);
  });

  it("refuses a payment of the wrong amount, and keeps it pending", async () => {
    const { token, reference } = await startPayment();
    verifyMock.mockResolvedValue(paidTransaction(reference, 100));
    const { data } = await (
      await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", token), { params: Promise.resolve({ reference }) })
    ).json();
    expect(data.order.status).toBe("pending");
    expect(data.user.membership.status).toBe("none");
  });

  it("keeps unfinished (abandoned) payments pending and reports pending while Paystack is unreachable", async () => {
    const first = await startPayment();
    verifyMock.mockRejectedValueOnce(new Error("timeout"));
    let body = await (
      await getOrder(authed(`/api/app/v1/orders/${first.reference}`, "GET", first.token), {
        params: Promise.resolve({ reference: first.reference }),
      })
    ).json();
    expect(body.data.order.status).toBe("pending");

    // Leaving the app to pay by transfer or a bank app comes back as "abandoned":
    // not paid yet, but not failed either.
    verifyMock.mockResolvedValueOnce({ ...paidTransaction(first.reference), status: "abandoned" });
    body = await (
      await getOrder(authed(`/api/app/v1/orders/${first.reference}`, "GET", first.token), {
        params: Promise.resolve({ reference: first.reference }),
      })
    ).json();
    expect(body.data.order.status).toBe("pending");

    // A real decline is a failure.
    verifyMock.mockResolvedValueOnce({ ...paidTransaction(first.reference), status: "failed" });
    body = await (
      await getOrder(authed(`/api/app/v1/orders/${first.reference}`, "GET", first.token), {
        params: Promise.resolve({ reference: first.reference }),
      })
    ).json();
    expect(body.data.order.status).toBe("failed");
  });

  it("still counts a payment that arrives after the order was marked failed, once", async () => {
    const { user, token, reference } = await startPayment();
    verifyMock.mockResolvedValueOnce({ ...paidTransaction(reference), status: "failed" });
    await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", token), { params: Promise.resolve({ reference }) });
    expect(await Order.findOne({ reference })).toMatchObject({ status: "failed" });

    // Paystack's webhook then confirms the money arrived.
    const result = await applyOfferPayment(paidTransaction(reference));
    expect(result).toMatchObject({ ok: true, applied: true });
    expect(await Order.findOne({ reference })).toMatchObject({ status: "paid" });
    const end = (await Membership.findOne({ userId: user._id }))?.accessEndsAt?.getTime() ?? 0;
    expect(end).toBeGreaterThan(Date.now() + 27 * DAY);

    // The webhook retrying doesn't add another month.
    expect(await applyOfferPayment(paidTransaction(reference))).toMatchObject({ ok: true, applied: false });
    expect((await Membership.findOne({ userId: user._id }))?.accessEndsAt?.getTime()).toBe(end);
  });

  it("only shows people their own orders, and lists paid and failed ones as billing history", async () => {
    const { token, reference } = await startPayment();
    const stranger = await member();
    const res = await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", stranger.token), {
      params: Promise.resolve({ reference }),
    });
    expect(res.status).toBe(404);

    // Still pending: not in history yet.
    let list = (await (await listOrders(authed("/api/app/v1/orders", "GET", token))).json()).data.orders;
    expect(list).toEqual([]);

    verifyMock.mockResolvedValue(paidTransaction(reference));
    await getOrder(authed(`/api/app/v1/orders/${reference}`, "GET", token), { params: Promise.resolve({ reference }) });
    list = (await (await listOrders(authed("/api/app/v1/orders", "GET", token))).json()).data.orders;
    expect(list).toEqual([
      expect.objectContaining({ reference, name: "Growth Circle", formatted: "₦4,800", status: "paid" }),
    ]);
  });
});

describe("return page and renewal pushes", () => {
  it("sends the person back into the app with the reference, and only to the app", async () => {
    const res = await checkoutReturn(
      new Request("http://localhost/api/app/v1/checkout/return?reference=OT-GC-1&app=exp%3A%2F%2Fhost%2F--%2Fpayment-complete")
    );
    const html = await res.text();
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("exp://host/--/payment-complete?reference=OT-GC-1");

    const evil = await (
      await checkoutReturn(new Request("http://localhost/x?reference=R1&app=https%3A%2F%2Fevil.example"))
    ).text();
    expect(evil).toContain("ourtalento://payment-complete?reference=R1");
    expect(evil).not.toContain("evil.example");
  });

  it("pushes a renewal reminder 3 days before the month ends", async () => {
    const { user } = await member();
    await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + 2 * DAY) });
    await DeviceToken.create({ userId: user._id, token: "ExponentPushToken[r]", platform: "android" });

    await runConsultingReminders();
    const pushes = fetchMock.mock.calls.filter(([url]) => String(url).includes("exp.host"));
    expect(pushes).toHaveLength(1);
    expect(JSON.parse(pushes[0][1].body)[0]).toMatchObject({ title: "Your Growth Circle month ends soon" });
  });

  it("forgets phones Expo says no longer have the app", async () => {
    const { user } = await member();
    await Membership.create({ userId: user._id, accessEndsAt: new Date(Date.now() + DAY) });
    await DeviceToken.create({ userId: user._id, token: "ExponentPushToken[gone]", platform: "ios" });
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: [{ status: "error", details: { error: "DeviceNotRegistered" } }] }))
    );
    await runConsultingReminders();
    expect(await DeviceToken.countDocuments()).toBe(0);
  });
});
