import { POST as recheckPayment } from "../../src/app/api/admin/users/[id]/recheck-payment/route";
import { POST as sendReminder } from "../../src/app/api/admin/users/[id]/verification-reminder/route";
import { POST as verifyEmail } from "../../src/app/api/admin/users/[id]/verify-email/route";
import { POST as checkout } from "../../src/app/api/offers/checkout/route";
import { POST as verifyOffer } from "../../src/app/api/offers/verify/route";
import {
  sendCircleWelcomeEmail,
  sendPaymentConfirmationEmail,
  sendVerificationReminderEmail,
} from "../../src/lib/mailer";
import { isOtpValid } from "../../src/lib/otp";
import {
  initializePaystackPayment,
  listPaystackSuccessfulPayments,
  verifyPaystackPayment,
} from "../../src/lib/paystack";
import { getSession } from "../../src/lib/session";
import { getCurrentUserDocument, requireAuthenticatedUser } from "../../src/lib/server-auth";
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
  requireAdminUser: jest.fn().mockResolvedValue({ role: "admin" }),
  getCurrentUserDocument: jest.fn(),
  requireAuthenticatedUser: jest.fn(),
}));
jest.mock("../../src/lib/mailer", () => ({
  sendVerificationReminderEmail: jest.fn().mockResolvedValue(undefined),
  sendPaymentConfirmationEmail: jest.fn().mockResolvedValue(undefined),
  sendOfferPaymentEmail: jest.fn().mockResolvedValue(undefined),
  sendCircleWelcomeEmail: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  initializePaystackPayment: jest.fn(),
  verifyPaystackPayment: jest.fn(),
  listPaystackSuccessfulPayments: jest.fn().mockResolvedValue([]),
}));

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (url: string) => new Request(`http://localhost${url}`, { method: "POST" });

function signInAs(user: { _id: unknown; role: string }) {
  jest.mocked(getCurrentUserDocument).mockResolvedValue(user as never);
  jest.mocked(requireAuthenticatedUser).mockResolvedValue(user as never);
  jest.mocked(getSession).mockResolvedValue({ userId: String(user._id), role: user.role } as never);
}

/** A Growth Circle checkout, left pending as if the webhook never arrived. */
async function pendingCircleOrder() {
  const user = await createStudent({ emailVerified: true });
  signInAs(user);
  await checkout(jsonRequest("/x", "POST", { offer: "growth_circle" }));
  const order = (await Order.findOne({ userId: user._id }))!;
  return { user, order };
}

/** Paystack's record of a bank transfer where the customer also paid the fee. */
function paidWithFees(order: { reference: string; amount: number; _id: unknown }) {
  return {
    status: "success",
    amount: 497462,
    requested_amount: order.amount * 100,
    currency: "NGN",
    reference: order.reference,
    paid_at: new Date().toISOString(),
    metadata: { kind: "offer", orderId: String(order._id) },
    customer: { email: "x@example.com" },
  };
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_admin_actions";
});

beforeEach(async () => {
  await resetDatabase();
  jest.clearAllMocks();
  jest.mocked(listPaystackSuccessfulPayments).mockResolvedValue([]);
  jest.mocked(initializePaystackPayment).mockImplementation(async ({ reference }) => ({
    authorization_url: `https://checkout.paystack.com/${reference}`,
    access_code: "code",
    reference,
  }));
});

afterAll(disconnectDatabase);

describe("returning from Paystack", () => {
  it("still finds the payment when the reference arrives twice", async () => {
    const { order } = await pendingCircleOrder();
    jest.mocked(verifyPaystackPayment).mockResolvedValue(paidWithFees(order) as never);

    const response = await verifyOffer(
      jsonRequest("/x", "POST", { reference: [order.reference, order.reference] })
    );

    expect(response.status).toBe(200);
    expect((await Order.findById(order._id))!.status).toBe("paid");
  });
});

describe("admin: check payment on Paystack", () => {
  it("records a Growth Circle payment the site missed, once, and sends the welcome", async () => {
    const { user, order } = await pendingCircleOrder();
    jest.mocked(verifyPaystackPayment).mockResolvedValue(paidWithFees(order) as never);

    const first = await (await recheckPayment(post("/x"), params(String(user._id)))).json();
    expect(first.data).toMatchObject({ recorded: ["Growth Circle"], unpaid: 0, mismatched: [] });
    expect((await Order.findById(order._id))!.status).toBe("paid");
    expect(await Membership.findOne({ userId: user._id })).toBeTruthy();
    expect(jest.mocked(sendCircleWelcomeEmail)).toHaveBeenCalledTimes(1);

    const second = await (await recheckPayment(post("/x"), params(String(user._id)))).json();
    expect(second.data.recorded).toEqual([]);
    expect(jest.mocked(sendCircleWelcomeEmail)).toHaveBeenCalledTimes(1);
  });

  it("leaves unpaid checkouts alone", async () => {
    const { user, order } = await pendingCircleOrder();
    jest.mocked(verifyPaystackPayment).mockResolvedValue({ ...paidWithFees(order), status: "abandoned" } as never);

    const result = await (await recheckPayment(post("/x"), params(String(user._id)))).json();

    expect(result.data).toMatchObject({ recorded: [], unpaid: 1 });
    expect((await Order.findById(order._id))!.status).toBe("pending");
  });

  it("records a membership plan payment found by email", async () => {
    const user = await createStudent({ emailVerified: true });
    const reference = `Ourtalento-${user._id}-1765000000000`;
    jest.mocked(listPaystackSuccessfulPayments).mockResolvedValue([
      {
        status: "success",
        amount: 496800,
        requested_amount: 480000,
        currency: "NGN",
        reference,
        paid_at: new Date().toISOString(),
        metadata: { planType: "monthly", program: "monthly", amount: "4800", userId: String(user._id) },
        customer: { email: user.email },
      },
    ] as never);

    const result = await (await recheckPayment(post("/x"), params(String(user._id)))).json();

    expect(result.data.recorded).toEqual(["Membership plan"]);
    const saved = (await User.findById(user._id))!;
    expect(saved.paymentStatus).toBe(true);
    expect(saved.paymentReferences).toContain(reference);
    expect(jest.mocked(sendPaymentConfirmationEmail)).toHaveBeenCalledTimes(1);
  });
});

describe("admin: email verification", () => {
  it("marks an email as verified", async () => {
    const user = await createStudent({ emailVerified: false });

    const response = await verifyEmail(post("/x"), params(String(user._id)));

    expect(response.status).toBe(200);
    expect((await User.findById(user._id))!.emailVerified).toBe(true);
  });

  it("emails a fresh code that lasts a day", async () => {
    const user = await createStudent({ emailVerified: false });

    const response = await sendReminder(post("/x"), params(String(user._id)));

    expect(response.status).toBe(200);
    const [input] = jest.mocked(sendVerificationReminderEmail).mock.calls[0];
    expect(input.email).toBe(user.email);
    expect(input.verifyUrl).toContain(`/verify-email?email=${encodeURIComponent(user.email)}`);
    const saved = (await User.findById(user._id))!;
    expect(isOtpValid(input.otp, saved.verificationOtp?.codeHash)).toBe(true);
    const hoursLeft = (saved.verificationOtp!.expiresAt!.getTime() - Date.now()) / 3600000;
    expect(hoursLeft).toBeGreaterThan(23);
  });

  it("does not remind someone who is already verified", async () => {
    const user = await createStudent({ emailVerified: true });

    const response = await sendReminder(post("/x"), params(String(user._id)));

    expect(response.status).toBe(400);
    expect(jest.mocked(sendVerificationReminderEmail)).not.toHaveBeenCalled();
  });
});
