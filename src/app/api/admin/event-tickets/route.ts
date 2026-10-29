import { connectToDatabase } from "../../../../lib/db";
import { sanitizeEventTicket } from "../../../../lib/event-ticketing";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { EventTicket } from "../../../../models/EventTicket";

const PAYMENT_STATUSES = ["paid", "pending", "failed"] as const;
type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    const { searchParams } = new URL(request.url);
    const event = searchParams.get("event")?.trim() ?? "";
    const search = searchParams.get("search")?.trim() ?? "";
    const statusParam = searchParams.get("status")?.trim() ?? "";
    const status = PAYMENT_STATUSES.includes(statusParam as PaymentStatus)
      ? (statusParam as PaymentStatus)
      : "";

    // Event filter and search apply to both the list and the status counts,
    // so the counts always describe the registrants the admin is looking at.
    const baseQuery: Record<string, unknown> = {};

    if (event) {
      baseQuery.eventName = {
        $regex: escapeRegex(event),
        $options: "i",
      };
    }

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      baseQuery.$or = [
        { userName: pattern },
        { email: pattern },
        { phoneNumber: pattern },
        { ticketId: pattern },
        { eventName: pattern },
      ];
    }

    const query = status ? { ...baseQuery, paymentStatus: status } : baseQuery;

    const [tickets, eventNames, statusGroups] = await Promise.all([
      EventTicket.find(query)
        .sort({ createdAt: -1 })
        .limit(1000)
        .lean(),
      EventTicket.distinct("eventName"),
      EventTicket.aggregate<{ _id: PaymentStatus; count: number }>([
        { $match: baseQuery },
        { $group: { _id: "$paymentStatus", count: { $sum: 1 } } },
      ]),
    ]);

    const counts = { all: 0, paid: 0, pending: 0, failed: 0 };
    for (const group of statusGroups) {
      if (group._id in counts) counts[group._id] = group.count;
      counts.all += group.count;
    }

    return ok({
      tickets: tickets.map(sanitizeEventTicket),
      eventNames: eventNames.sort((a: string, b: string) => a.localeCompare(b)),
      count: tickets.length,
      counts,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
