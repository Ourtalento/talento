import { createHmac } from "crypto";
import { POST as recheck } from "../../src/app/api/admin/event-tickets/recheck/route";
import { POST as verify } from "../../src/app/api/events/personal-branding-workshop/verify/route";
import { POST as webhook } from "../../src/app/api/paystack/webhook/route";
import { sendPersonalBrandingWorkshopTicketEmail } from "../../src/lib/event-ticket-mailer";
import { PERSONAL_BRANDING_WORKSHOP } from "../../src/lib/events/personal-branding-workshop";
import { verifyPaystackPayment } from "../../src/lib/paystack";
import { EventTicket } from "../../src/models/EventTicket";
import { disconnectDatabase, jsonRequest, resetDatabase } from "./helpers";

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  after: jest.fn(),
}));

jest.mock("../../src/lib/server-auth", () => ({
  requireAdminUser: jest.fn().mockResolvedValue({ role: "admin" }),
}));

jest.mock("../../src/lib/event-ticket-mailer", () => ({
  sendPersonalBrandingWorkshopTicketEmail: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../src/lib/paystack", () => ({
  ...jest.requireActual("../../src/lib/paystack"),
  verifyPaystackPayment: jest.fn(),
}));

const verifyPaystackPaymentMock = jest.mocked(verifyPaystackPayment);
const sendTicketEmailMock = jest.mocked(sendPersonalBrandingWorkshopTicketEmail);

// What Paystack charges for a ₦13,000 ticket when fees are passed to the
// customer (shown as NGN 13,299.50 on the Paystack dashboard).
const AMOUNT_WITH_FEES_KOBO = 1_329_950;

const TICKET = {
  ticketId: "PBW26-ABC123",
  paymentReference: "PBW-123-abc",
  email: "attendee@example.com",
};

function createTicket(paymentStatus: "pending" | "failed" = "pending") {
  return EventTicket.create({
    eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
    eventName: PERSONAL_BRANDING_WORKSHOP.name,
    eventDate: PERSONAL_BRANDING_WORKSHOP.dateLabel,
    userName: "Attendee",
    phoneNumber: "08000000000",
    amountDue: PERSONAL_BRANDING_WORKSHOP.amount,
    paymentStatus,
    ...TICKET,
  });
}

function paystackTransaction(overrides: Record<string, unknown> = {}) {
  return {
    status: "success",
    amount: AMOUNT_WITH_FEES_KOBO,
    currency: "NGN",
    reference: TICKET.paymentReference,
    metadata: {
      eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
      ticketId: TICKET.ticketId,
    },
    customer: { email: TICKET.email },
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

async function savedStatus() {
  return (await EventTicket.findOne({ ticketId: TICKET.ticketId })).paymentStatus;
}

beforeAll(() => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_workshop";
});

beforeEach(async () => {
  await resetDatabase();
  verifyPaystackPaymentMock.mockReset();
  sendTicketEmailMock.mockClear();
});

afterAll(disconnectDatabase);

describe("workshop payments where the customer pays Paystack fees", () => {
  it("marks the ticket paid on browser verification", async () => {
    await createTicket();
    verifyPaystackPaymentMock.mockResolvedValue(paystackTransaction());

    const response = await verify(
      jsonRequest("/api/events/personal-branding-workshop/verify", "POST", {
        reference: TICKET.paymentReference,
      })
    );

    expect(response.status).toBe(200);
    expect(await savedStatus()).toBe("paid");
  });

  it("marks the ticket paid from the webhook", async () => {
    await createTicket();

    const response = await webhook(signedWebhook(paystackTransaction()));

    expect(response.status).toBe(200);
    expect(await savedStatus()).toBe("paid");
  });

  it("still rejects a payment below the ticket price", async () => {
    await createTicket();
    verifyPaystackPaymentMock.mockResolvedValue(
      paystackTransaction({ amount: 1_000_000 })
    );

    const response = await verify(
      jsonRequest("/api/events/personal-branding-workshop/verify", "POST", {
        reference: TICKET.paymentReference,
      })
    );

    expect(response.status).toBe(400);
    expect(await savedStatus()).toBe("failed");
  });
});

describe("admin re-checking a workshop payment", () => {
  it("fixes a ticket wrongly marked failed and sends the ticket email", async () => {
    await createTicket("failed");
    verifyPaystackPaymentMock.mockResolvedValue(paystackTransaction());

    const response = await recheck(
      jsonRequest("/api/admin/event-tickets/recheck", "POST", {
        ticketId: TICKET.ticketId,
      })
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.data.updated).toBe(true);
    expect(await savedStatus()).toBe("paid");
    expect(sendTicketEmailMock).toHaveBeenCalledTimes(1);
  });

  it("leaves the ticket alone when Paystack says it was abandoned", async () => {
    await createTicket("pending");
    verifyPaystackPaymentMock.mockResolvedValue(
      paystackTransaction({ status: "abandoned" })
    );

    const response = await recheck(
      jsonRequest("/api/admin/event-tickets/recheck", "POST", {
        ticketId: TICKET.ticketId,
      })
    );

    expect(response.status).toBe(409);
    expect(await savedStatus()).toBe("pending");
    expect(sendTicketEmailMock).not.toHaveBeenCalled();
  });
});
