import { connectToDatabase } from "../../../../../lib/db";
import {
  getWorkshopTransactionMismatch,
  markPersonalBrandingWorkshopTicketPaid,
  sanitizeEventTicket,
} from "../../../../../lib/event-ticketing";
import { PERSONAL_BRANDING_WORKSHOP } from "../../../../../lib/events/personal-branding-workshop";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { verifyPaystackPayment } from "../../../../../lib/paystack";
import { requireAdminUser } from "../../../../../lib/server-auth";
import { EventTicket } from "../../../../../models/EventTicket";

export const runtime = "nodejs";

// Re-checks a workshop ticket against Paystack and marks it paid (sending the
// ticket email) when Paystack confirms a matching successful payment.
export async function POST(request: Request) {
  try {
    await connectToDatabase();
    await requireAdminUser();

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return fail("Invalid request.", 400);
    }

    const ticketId = String(body.ticketId ?? "").trim();
    if (!ticketId) return fail("Ticket ID is required.", 422);

    const ticket = await EventTicket.findOne({
      ticketId,
      eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
    });
    if (!ticket) return fail("Ticket registration was not found.", 404);

    if (ticket.paymentStatus === "paid") {
      return ok({ ticket: sanitizeEventTicket(ticket), updated: false });
    }

    let transaction;
    try {
      transaction = await verifyPaystackPayment(ticket.paymentReference);
    } catch (error) {
      console.error(`Admin re-check failed for ${ticket.paymentReference}`, error);
      return fail(
        error instanceof Error
          ? `Paystack could not verify this payment: ${error.message}`
          : "Paystack could not verify this payment.",
        502
      );
    }

    if (transaction.status !== "success") {
      return fail(
        `Paystack reports this payment as "${transaction.status}", so it was not marked paid.`,
        409
      );
    }

    const mismatch = getWorkshopTransactionMismatch(ticket, transaction);
    if (mismatch) return fail(mismatch, 409);

    const result = await markPersonalBrandingWorkshopTicketPaid({
      reference: ticket.paymentReference,
      expectedEmail: transaction.customer?.email,
      expectedTicketId: transaction.metadata?.ticketId,
      sendEmail: true,
    });

    if (!result) {
      return fail("The payment could not be matched to this ticket.", 409);
    }

    return ok({
      ticket: sanitizeEventTicket(result.ticket),
      updated: true,
      emailSent: result.emailSent,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Forbidden") return fail("Forbidden", 403);
    }

    return handleRouteError(error);
  }
}
