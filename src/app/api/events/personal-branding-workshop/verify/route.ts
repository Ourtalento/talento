import { after } from "next/server";
import { connectToDatabase } from "../../../../../lib/db";
import {
  generateTicketQrDataUrl,
  markPersonalBrandingWorkshopTicketPaid,
  sanitizeEventTicket,
  sendPersonalBrandingWorkshopTicketConfirmationIfNeeded,
} from "../../../../../lib/event-ticketing";
import { PERSONAL_BRANDING_WORKSHOP } from "../../../../../lib/events/personal-branding-workshop";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { verifyPaystackPayment } from "../../../../../lib/paystack";
import { EventTicket } from "../../../../../models/EventTicket";

export const runtime = "nodejs";

class VerificationTimeoutError extends Error {
  constructor() {
    super("Payment verification timed out.");
    this.name = "VerificationTimeoutError";
  }
}

async function withVerificationTimeout<T>(promise: Promise<T>, ms = 8_000) {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new VerificationTimeoutError()), ms);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function deferTicketEmail(ticket: InstanceType<typeof EventTicket>) {
  if (ticket.confirmationEmailSent) return;

  const ticketId = String(ticket.ticketId);
  after(async () => {
    try {
      await sendPersonalBrandingWorkshopTicketConfirmationIfNeeded(ticketId);
    } catch (error) {
      console.error(`Deferred workshop ticket email failed for ${ticketId}`, error);
    }
  });
}

async function paidResponse(ticket: InstanceType<typeof EventTicket>) {
  let qrCodeImage: string | null = null;
  try {
    if (ticket.qrCodeData) {
      qrCodeImage = await generateTicketQrDataUrl(ticket.qrCodeData);
    }
  } catch (error) {
    // QR rendering should not hide a successfully verified payment. Email
    // delivery remains independently retryable.
    console.error(`Could not render QR for ${ticket.ticketId}`, error);
  }

  return ok({
    paymentStatus: "paid",
    ticket: sanitizeEventTicket(ticket),
    qrCodeImage,
    emailStatus: ticket.confirmationEmailSent ? "sent" : "pending",
  });
}

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return fail("Invalid verification request.", 400);
    }

    const reference = String(body.reference ?? "").trim();
    if (!reference) return fail("Payment reference is required.", 422);

    await connectToDatabase();

    const ticket = await EventTicket.findOne({
      paymentReference: reference,
      eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
    });

    if (!ticket) return fail("Ticket registration was not found.", 404);

    if (ticket.paymentStatus === "paid") {
      const result = await markPersonalBrandingWorkshopTicketPaid({
        reference,
        sendEmail: false,
      });
      const paidTicket = result?.ticket ?? ticket;
      deferTicketEmail(paidTicket);
      return paidResponse(paidTicket);
    }

    let transaction;
    try {
      transaction = await withVerificationTimeout(
        verifyPaystackPayment(reference)
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Paystack is not configured."
      ) {
        return fail("Payment verification is temporarily unavailable.", 503);
      }

      // Paystack can occasionally take a few seconds to expose a transaction
      // after redirect. Keep the registration pending so the client can retry.
      console.error(`Paystack verification deferred for ${reference}`, error);
      return ok(
        {
          paymentStatus: "pending",
          message:
            "Your payment is still being confirmed. We will retry automatically.",
        },
        202
      );
    }

    const metadata = transaction.metadata ?? {};
    const amountMatches =
      transaction.currency === PERSONAL_BRANDING_WORKSHOP.currency &&
      transaction.amount === PERSONAL_BRANDING_WORKSHOP.amount * 100;
    const eventMatches = metadata.eventSlug === PERSONAL_BRANDING_WORKSHOP.slug;
    const ticketMatches =
      !metadata.ticketId || metadata.ticketId === ticket.ticketId;
    const emailMatches =
      transaction.customer?.email?.toLowerCase() === ticket.email.toLowerCase();

    if (transaction.status !== "success") {
      if (["failed", "abandoned", "reversed"].includes(transaction.status)) {
        ticket.paymentStatus = "failed";
        await ticket.save();
        return fail(
          "The payment was not completed. You can return to registration and try again.",
          402
        );
      }

      return ok(
        {
          paymentStatus: "pending",
          message:
            "Your payment is still being confirmed. We will retry automatically.",
        },
        202
      );
    }

    if (!amountMatches || !eventMatches || !ticketMatches || !emailMatches) {
      ticket.paymentStatus = "failed";
      await ticket.save();
      return fail(
        "The payment details did not match this workshop registration. Please contact support with your payment reference.",
        400
      );
    }

    const result = await markPersonalBrandingWorkshopTicketPaid({
      reference,
      expectedEmail: transaction.customer?.email,
      expectedTicketId: metadata.ticketId,
      sendEmail: false,
    });

    if (!result) {
      return fail(
        "The payment was confirmed but the ticket could not be matched. Please contact support with your payment reference.",
        409
      );
    }

    deferTicketEmail(result.ticket);
    return paidResponse(result.ticket);
  } catch (error) {
    return handleRouteError(error);
  }
}
