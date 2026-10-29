import { randomBytes } from "crypto";
import { EventTicket } from "../models/EventTicket";
import { sendPersonalBrandingWorkshopTicketEmail } from "./event-ticket-mailer";
import { PERSONAL_BRANDING_WORKSHOP } from "./events/personal-branding-workshop";
import { renderQrPng } from "./qr-code";

type EventTicketRecord = {
  _id?: unknown;
  id?: string;
  eventSlug?: string;
  eventName?: string;
  eventDate?: string;
  userName?: string;
  email?: string;
  phoneNumber?: string;
  ticketId?: string;
  amountDue?: number;
  amountPaid?: number;
  currency?: string;
  paymentReference?: string;
  paymentStatus?: string;
  paymentTimestamp?: Date | string | null;
  qrCodeData?: string;
  confirmationEmailSent?: boolean;
  emailDeliveryStatus?: string;
  lastEmailSentAt?: Date | string | null;
  lastEmailError?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type TicketRegistrationInput = {
  name: string;
  email: string;
  phoneNumber: string;
};

export function validateTicketRegistrationInput(input: unknown): {
  value?: TicketRegistrationInput;
  errors?: Record<string, string>;
} {
  const source = (input ?? {}) as Record<string, unknown>;
  const name = String(source.name ?? "").trim().replace(/\s+/g, " ");
  const email = String(source.email ?? "").trim().toLowerCase();
  const phoneNumber = String(source.phoneNumber ?? "").trim();
  const errors: Record<string, string> = {};

  if (name.length < 2 || name.length > 120) {
    errors.name = "Enter your full name (2–120 characters).";
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email = "Enter a valid email address.";
  }

  const phoneDigits = phoneNumber.replace(/\D/g, "");
  if (
    phoneNumber.length > 30 ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15 ||
    !/^\+?[0-9][0-9\s().-]+$/.test(phoneNumber)
  ) {
    errors.phoneNumber = "Enter a valid phone number.";
  }

  if (Object.keys(errors).length) return { errors };
  return { value: { name, email, phoneNumber } };
}

export function createTicketId() {
  return `PBW26-${randomBytes(6).toString("hex").toUpperCase()}`;
}

export function createTicketPaymentReference() {
  return `PBW-${Date.now()}-${randomBytes(6).toString("hex")}`;
}

type WorkshopTransaction = {
  amount?: number;
  currency?: string;
  metadata?: Record<string, string>;
  customer?: { email?: string };
};

// When the Paystack account passes transaction fees to the customer, the
// charged amount is the ticket price plus fees (e.g. ₦13,299.50 for a
// ₦13,000 ticket), so the amount only has to cover the price, not equal it.
export function isWorkshopPaymentAmountValid(transaction: WorkshopTransaction) {
  return (
    transaction.currency === PERSONAL_BRANDING_WORKSHOP.currency &&
    typeof transaction.amount === "number" &&
    transaction.amount >= PERSONAL_BRANDING_WORKSHOP.amount * 100
  );
}

// Returns why a successful Paystack transaction cannot be applied to this
// ticket, or null when it belongs to the ticket.
export function getWorkshopTransactionMismatch(
  ticket: { ticketId: string; email: string },
  transaction: WorkshopTransaction
) {
  const metadata = transaction.metadata ?? {};

  if (!isWorkshopPaymentAmountValid(transaction)) {
    return "The amount paid does not cover the workshop ticket price.";
  }
  if (metadata.eventSlug !== PERSONAL_BRANDING_WORKSHOP.slug) {
    return "The payment is not for this workshop.";
  }
  if (metadata.ticketId && metadata.ticketId !== ticket.ticketId) {
    return "The payment belongs to a different ticket.";
  }
  if (
    transaction.customer?.email?.toLowerCase() !== ticket.email.toLowerCase()
  ) {
    return "The payment email does not match the registration email.";
  }

  return null;
}

function stringifyId(value: unknown) {
  return value ? String(value) : undefined;
}

export function sanitizeEventTicket(ticket: EventTicketRecord) {
  return {
    id: stringifyId(ticket._id) ?? ticket.id,
    eventSlug: ticket.eventSlug,
    eventName: ticket.eventName,
    eventDate: ticket.eventDate,
    name: ticket.userName,
    email: ticket.email,
    phoneNumber: ticket.phoneNumber,
    ticketId: ticket.ticketId,
    amountPaid: ticket.amountPaid,
    currency: ticket.currency,
    paymentStatus: ticket.paymentStatus,
    paymentTimestamp: ticket.paymentTimestamp,
    confirmationEmailSent: ticket.confirmationEmailSent,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

export function buildTicketQrData(ticket: {
  ticketId: string;
  eventSlug: string;
  eventName: string;
}) {
  // The QR intentionally contains no attendee PII. The unique ticket ID is the
  // lookup key that identifies the holder in the event_tickets collection.
  return JSON.stringify({
    version: 1,
    ticketId: ticket.ticketId,
    eventSlug: ticket.eventSlug,
    eventName: ticket.eventName,
  });
}

export async function generateTicketQrPng(qrCodeData: string) {
  return renderQrPng(qrCodeData);
}

export async function generateTicketQrDataUrl(qrCodeData: string) {
  const png = await generateTicketQrPng(qrCodeData);
  return `data:image/png;base64,${png.toString("base64")}`;
}

export async function sendPersonalBrandingWorkshopTicketConfirmationIfNeeded(
  ticketId: string
) {
  const staleSendingBefore = new Date(Date.now() - 5 * 60 * 1000);

  // Claim email delivery atomically so webhook and browser verification cannot
  // send duplicate confirmation emails if they complete at the same time.
  const claimed = await EventTicket.findOneAndUpdate(
    {
      ticketId,
      paymentStatus: "paid",
      confirmationEmailSent: false,
      $or: [
        { emailDeliveryStatus: { $in: ["pending", "failed"] } },
        {
          emailDeliveryStatus: "sending",
          emailDeliveryAttemptedAt: { $lt: staleSendingBefore },
        },
      ],
    },
    {
      $set: {
        emailDeliveryStatus: "sending",
        emailDeliveryAttemptedAt: new Date(),
        lastEmailError: "",
      },
    },
    { new: true }
  );

  if (!claimed) return false;

  try {
    const qrCodePng = await generateTicketQrPng(claimed.qrCodeData);

    await sendPersonalBrandingWorkshopTicketEmail({
      email: claimed.email,
      userName: claimed.userName,
      phoneNumber: claimed.phoneNumber,
      ticketId: claimed.ticketId,
      amountPaid: claimed.amountPaid,
      eventName: claimed.eventName,
      eventDate: claimed.eventDate,
      qrCodePng,
    });

    await EventTicket.updateOne(
      { _id: claimed._id },
      {
        $set: {
          confirmationEmailSent: true,
          emailDeliveryStatus: "sent",
          lastEmailSentAt: new Date(),
          lastEmailError: "",
        },
      }
    );
    return true;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message.slice(0, 500)
        : "Email delivery failed.";

    console.error(`Ticket email failed for ${ticketId}`, error);
    await EventTicket.updateOne(
      { _id: claimed._id },
      {
        $set: {
          emailDeliveryStatus: "failed",
          lastEmailError: message,
        },
      }
    );
    return false;
  }
}

export async function markPersonalBrandingWorkshopTicketPaid({
  reference,
  expectedEmail,
  expectedTicketId,
  sendEmail = true,
}: {
  reference: string;
  expectedEmail?: string;
  expectedTicketId?: string;
  sendEmail?: boolean;
}) {
  const ticket = await EventTicket.findOne({
    paymentReference: reference,
    eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
  });

  if (!ticket) return null;
  if (
    expectedEmail &&
    ticket.email.toLowerCase() !== expectedEmail.toLowerCase()
  ) {
    return null;
  }
  if (expectedTicketId && ticket.ticketId !== expectedTicketId) return null;

  if (ticket.paymentStatus !== "paid" || !ticket.paymentTimestamp) {
    ticket.paymentStatus = "paid";
    ticket.amountPaid = PERSONAL_BRANDING_WORKSHOP.amount;
    ticket.paymentTimestamp = ticket.paymentTimestamp ?? new Date();
    ticket.qrCodeData =
      ticket.qrCodeData ||
      buildTicketQrData({
        ticketId: ticket.ticketId,
        eventSlug: ticket.eventSlug,
        eventName: ticket.eventName,
      });
    await ticket.save();
  }

  let emailSent = Boolean(ticket.confirmationEmailSent);
  if (sendEmail && !emailSent) {
    emailSent = await sendPersonalBrandingWorkshopTicketConfirmationIfNeeded(
      ticket.ticketId
    );
  }

  const freshTicket = await EventTicket.findById(ticket._id);

  return {
    ticket: freshTicket ?? ticket,
    emailSent: emailSent || Boolean(freshTicket?.confirmationEmailSent),
  };
}
