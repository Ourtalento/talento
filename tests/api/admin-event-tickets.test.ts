import { GET } from "../../src/app/api/admin/event-tickets/route";
import { PERSONAL_BRANDING_WORKSHOP } from "../../src/lib/events/personal-branding-workshop";
import { EventTicket } from "../../src/models/EventTicket";
import { disconnectDatabase, resetDatabase } from "./helpers";

jest.mock("../../src/lib/server-auth", () => ({
  requireAdminUser: jest.fn().mockResolvedValue({ role: "admin" }),
}));

let ticketCount = 0;

function createWorkshopTicket(paymentStatus: "paid" | "pending" | "failed") {
  ticketCount += 1;
  return EventTicket.create({
    eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
    eventName: PERSONAL_BRANDING_WORKSHOP.name,
    eventDate: PERSONAL_BRANDING_WORKSHOP.dateLabel,
    userName: `Attendee ${ticketCount}`,
    email: `attendee${ticketCount}@example.com`,
    phoneNumber: "08000000000",
    ticketId: `TKT-${ticketCount}`,
    amountDue: PERSONAL_BRANDING_WORKSHOP.amount,
    amountPaid: paymentStatus === "paid" ? PERSONAL_BRANDING_WORKSHOP.amount : 0,
    paymentReference: `REF-${ticketCount}`,
    paymentStatus,
    paymentTimestamp: paymentStatus === "paid" ? new Date() : null,
  });
}

async function listTickets(params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  const response = await GET(
    new Request(`http://localhost/api/admin/event-tickets?${query}`)
  );
  return { response, result: await response.json() };
}

beforeEach(resetDatabase);

afterAll(disconnectDatabase);

describe("admin personal branding workshop registrants", () => {
  beforeEach(async () => {
    await createWorkshopTicket("paid");
    await createWorkshopTicket("pending");
    await createWorkshopTicket("pending");
    await createWorkshopTicket("failed");
  });

  it("lists every registrant, including unpaid ones, by default", async () => {
    const { response, result } = await listTickets();

    expect(response.status).toBe(200);
    expect(result.data.tickets).toHaveLength(4);
    expect(result.data.counts).toEqual({ all: 4, paid: 1, pending: 2, failed: 1 });
    expect(result.data.eventNames).toEqual([PERSONAL_BRANDING_WORKSHOP.name]);
  });

  it("filters by payment status while keeping the full status counts", async () => {
    const { result } = await listTickets({ status: "pending" });

    expect(result.data.tickets).toHaveLength(2);
    expect(
      result.data.tickets.every(
        (ticket: { paymentStatus: string }) => ticket.paymentStatus === "pending"
      )
    ).toBe(true);
    expect(result.data.counts.all).toBe(4);
  });

  it("ignores an unknown status value", async () => {
    const { result } = await listTickets({ status: "refunded" });

    expect(result.data.tickets).toHaveLength(4);
  });
});
