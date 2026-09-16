import { connectToDatabase } from "../../../../lib/db";
import { sanitizeEventTicket } from "../../../../lib/event-ticketing";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { requireAdminUser } from "../../../../lib/server-auth";
import { EventTicket } from "../../../../models/EventTicket";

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

    const query: Record<string, unknown> = { paymentStatus: "paid" };

    if (event) {
      query.eventName = {
        $regex: escapeRegex(event),
        $options: "i",
      };
    }

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [
        { userName: pattern },
        { email: pattern },
        { phoneNumber: pattern },
        { ticketId: pattern },
        { eventName: pattern },
      ];
    }

    const [tickets, eventNames] = await Promise.all([
      EventTicket.find(query)
        .sort({ paymentTimestamp: -1, createdAt: -1 })
        .limit(1000)
        .lean(),
      EventTicket.distinct("eventName", { paymentStatus: "paid" }),
    ]);

    return ok({
      tickets: tickets.map(sanitizeEventTicket),
      eventNames: eventNames.sort((a: string, b: string) => a.localeCompare(b)),
      count: tickets.length,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
