import { sendEventRegistrationConfirmationEmail } from "./mailer";
import { EventRegistration } from "../models/EventRegistration";

export const COMMAND_THE_ROOM_EVENT = {
  slug: "command-the-room",
  title: "Command the Room",
  amount: 25000,
  currency: "NGN" as const,
};

type EventRegistrationRecord = {
  _id?: unknown;
  id?: string;
  eventSlug?: string;
  eventTitle?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  amount?: number;
  currency?: string;
  paymentReference?: string;
  paymentStatus?: string;
  paidAt?: Date | string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  confirmationEmailSent?: boolean;
  lastEmailSentAt?: Date | string | null;
};

function stringifyId(value: unknown) {
  if (!value) return undefined;
  return String(value);
}

export function sanitizeEventRegistration(registration: EventRegistrationRecord) {
  return {
    id: stringifyId(registration._id) ?? registration.id,
    eventSlug: registration.eventSlug,
    eventTitle: registration.eventTitle,
    firstName: registration.firstName,
    lastName: registration.lastName,
    email: registration.email,
    phone: registration.phone,
    amount: registration.amount,
    currency: registration.currency,
    paymentReference: registration.paymentReference,
    paymentStatus: registration.paymentStatus,
    paidAt: registration.paidAt,
    createdAt: registration.createdAt,
    updatedAt: registration.updatedAt,
    confirmationEmailSent: registration.confirmationEmailSent,
    lastEmailSentAt: registration.lastEmailSentAt,
  };
}

export async function markEventRegistrationPaid({
  reference,
  origin,
}: {
  reference: string;
  origin: string;
}) {
  const registration = await EventRegistration.findOne({
    paymentReference: reference,
    eventSlug: COMMAND_THE_ROOM_EVENT.slug,
  });

  if (!registration) return null;

  const wasAlreadyPaid = registration.paymentStatus === "paid";
  registration.paymentStatus = "paid";
  registration.paidAt = registration.paidAt ?? new Date();

  if (!registration.confirmationEmailSent) {
    await sendEventRegistrationConfirmationEmail({
      email: registration.email,
      firstName: registration.firstName,
      eventTitle: registration.eventTitle,
      amount: `₦${registration.amount.toLocaleString("en-NG")}`,
      eventUrl: `${origin}/communicationmasterclass`,
    });
    registration.confirmationEmailSent = true;
  }

  await registration.save();
  return { registration, wasAlreadyPaid };
}
