import { createHmac } from "crypto";
import { GET as cron } from "../../src/app/api/cron/subscriptions/route";
import { POST as webhook } from "../../src/app/api/paystack/webhook/route";
import { POST as verify } from "../../src/app/api/student/payments/paystack/verify/route";
import {
  sendPaymentConfirmationEmail,
  sendSubscriptionReminderEmail,
} from "../../src/lib/mailer";
import { verifyPaystackPayment } from "../../src/lib/paystack";
import { requireAuthenticatedUser } from "../../src/lib/server-auth";
import { User } from "../../src/models/User";
import { createStudent, disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("../../src/lib/mailer", () => ({
  sendPaymentConfirmationEmail: jest.fn().mockResolvedValue(undefined),
  sendSubscriptionReminderEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../src/lib/server-auth", () => ({
  requireAuthenticatedUser: jest.fn(),
}));

jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  verifyPaystackPayment: jest.fn(),
}));

const DAY = 24 * 60 * 60 * 1000;
const confirmationMock = jest.mocked(sendPaymentConfirmationEmail);
const reminderMock = jest.mocked(sendSubscriptionReminderEmail);
const verifyMock = jest.mocked(verifyPaystackPayment);
const authMock = jest.mocked(requireAuthenticatedUser);

function transaction(userId: string, overrides: Record<string, unknown> = {}) {
  return {
    status: "success",
    amount: 355330,
    requested_amount: 340000,
    currency: "NGN",
    reference: "Ourtalento-renew-1",
    paid_at: new Date().toISOString(),
    metadata: { userId, planType: "monthly", program: "monthly", amount: "3400" },
    customer: { email: "student@example.com" },
    ...overrides,
  };
}

function signedWebhook(data: unknown) {
  const body = JSON.stringify({ event: "charge.success", data });
  const signature = createHmac("sha512", process.env.PAYSTACK_SECRET_KEY!)
    .update(body)
    .digest("hex");
  return new Request("http://localhost/api/paystack/webhook", {
    method: "POST",
    headers: { "x-paystack-signature": signature },
    body,
  });
}

function activeStudent(daysLeft: number, extra: Record<string, unknown> = {}) {
  const end = new Date(Date.now() + daysLeft * DAY);
  return createStudent({
    paymentStatus: true,
    accessStatus: "active",
    accessStartDate: new Date(end.getTime() - 30 * DAY),
    accessEndDate: end,
    subscriptionExpiresAt: end,
    paidMonthsCount: 1,
    paymentConfirmationEmailSent: true,
    ...extra,
  });
}

function cronRequest(secret = "cron-secret") {
  return new Request("http://localhost/api/cron/subscriptions", {
    headers: { authorization: `Bearer ${secret}` },
  });
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_renewal";
  process.env.CRON_SECRET = "cron-secret";
});

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
});

afterAll(disconnectDatabase);

describe("renewing a membership", () => {
  it("adds the new month to the end of the current one and sends a renewal email", async () => {
    const student = await activeStudent(5);
    const oldEnd = student.accessEndDate!.getTime();

    const response = await webhook(signedWebhook(transaction(student.id)));
    expect(response.status).toBe(200);

    const saved = await User.findById(student.id);
    const newEnd = saved!.accessEndDate!.getTime();
    expect(newEnd - oldEnd).toBeGreaterThanOrEqual(28 * DAY);
    expect(saved!.paidMonthsCount).toBe(2);
    expect(confirmationMock).toHaveBeenCalledTimes(1);
    expect(confirmationMock.mock.calls[0][0]).toMatchObject({ renewal: true });
  });

  it("applies a payment once when both the webhook and the callback report it", async () => {
    const student = await activeStudent(5);
    const tx = transaction(student.id);

    await webhook(signedWebhook(tx));
    const afterWebhook = (await User.findById(student.id))!.accessEndDate!.getTime();

    authMock.mockResolvedValue((await User.findById(student.id))!);
    verifyMock.mockResolvedValue(tx as never);
    const response = await verify(
      jsonRequest("/api/student/payments/paystack/verify", "POST", { reference: tx.reference })
    );
    await webhook(signedWebhook(tx));

    expect(response.status).toBe(200);
    const saved = await User.findById(student.id);
    expect(saved!.accessEndDate!.getTime()).toBe(afterWebhook);
    expect(saved!.paidMonthsCount).toBe(2);
    expect(confirmationMock).toHaveBeenCalledTimes(1);
  });

  it("reactivates a student whose access already ran out", async () => {
    const student = await activeStudent(-3);

    await webhook(signedWebhook(transaction(student.id)));

    const saved = await User.findById(student.id);
    expect(saved!.accessStatus).toBe("active");
    expect(saved!.accessEndDate!.getTime()).toBeGreaterThan(Date.now() + 27 * DAY);
  });

  it("does not add time for an old payment an admin already approved by hand", async () => {
    const student = await activeStudent(25, { accessStartDate: new Date() });
    const before = student.accessEndDate!.getTime();

    await webhook(
      signedWebhook(
        transaction(student.id, { paid_at: new Date(Date.now() - 2 * DAY).toISOString() })
      )
    );

    const saved = await User.findById(student.id);
    expect(saved!.accessEndDate!.getTime()).toBe(before);
  });
});

describe("daily subscription cron", () => {
  it("rejects calls without the cron secret", async () => {
    expect((await cron(cronRequest("wrong"))).status).toBe(401);
  });

  it("sends each reminder once and expires lapsed memberships", async () => {
    const dueSoon = await activeStudent(3);
    await activeStudent(20);
    const lapsed = await activeStudent(-1);

    const first = await (await cron(cronRequest())).json();
    expect(first.data).toMatchObject({ sent: 1, expired: 1 });
    expect(reminderMock).toHaveBeenCalledTimes(1);
    expect(reminderMock.mock.calls[0][0]).toMatchObject({
      email: dueSoon.email,
      cadence: "3_days",
    });
    expect(reminderMock.mock.calls[0][0].renewUrl).toMatch(/\/dashboard\?renew=1$/);
    expect((await User.findById(lapsed.id))!.accessStatus).toBe("expired");

    const second = await (await cron(cronRequest())).json();
    expect(second.data).toMatchObject({ sent: 0, expired: 0 });
    expect(reminderMock).toHaveBeenCalledTimes(1);
  });
});
