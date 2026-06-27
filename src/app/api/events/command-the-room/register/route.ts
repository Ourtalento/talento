import { connectToDatabase } from "../../../../../lib/db";
import {
  COMMAND_THE_ROOM_EVENT,
  sanitizeEventRegistration,
  sendEventRegistrationConfirmationIfNeeded,
} from "../../../../../lib/event-registration";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import {
  initializePaystackPayment,
  isPaystackEnabled,
} from "../../../../../lib/paystack";
import { EventRegistration } from "../../../../../models/EventRegistration";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value: unknown) {
  return String(value ?? "").trim();
}

export async function POST(request: Request) {
  try {
    if (!isPaystackEnabled()) {
      return fail("Online payment is currently unavailable.", 503);
    }

    const body = await request.json();
    const firstName = clean(body.firstName);
    const lastName = clean(body.lastName);
    const email = clean(body.email).toLowerCase();
    const phone = clean(body.phone);

    const errors: Record<string, string> = {};
    if (firstName.length < 2) errors.firstName = "First name is required.";
    if (lastName.length < 2) errors.lastName = "Last name is required.";
    if (!emailPattern.test(email)) errors.email = "Enter a valid email address.";
    if (phone.replace(/\D/g, "").length < 7) {
      errors.phone = "Enter a valid phone number.";
    }

    if (Object.keys(errors).length) {
      return fail("Please correct the highlighted fields.", 422, errors);
    }

    await connectToDatabase();

    const existingPaid = await EventRegistration.findOne({
      eventSlug: COMMAND_THE_ROOM_EVENT.slug,
      email,
      paymentStatus: "paid",
    });

    if (existingPaid) {
      await sendEventRegistrationConfirmationIfNeeded(existingPaid);

      return ok({
        alreadyPaid: true,
        registration: sanitizeEventRegistration(existingPaid),
      });
    }

    const origin = new URL(request.url).origin;
    const reference = `CTR-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)
      .toUpperCase()}`;

    const payment = await initializePaystackPayment({
      email,
      amount: COMMAND_THE_ROOM_EVENT.amount,
      currency: COMMAND_THE_ROOM_EVENT.currency,
      reference,
      callbackUrl: `${origin}/communicationmasterclass?event_reference=${reference}`,
      metadata: {
        eventSlug: COMMAND_THE_ROOM_EVENT.slug,
        eventTitle: COMMAND_THE_ROOM_EVENT.title,
        firstName,
        lastName,
        phone,
        amount: String(COMMAND_THE_ROOM_EVENT.amount),
        currency: COMMAND_THE_ROOM_EVENT.currency,
      },
    });

    const registration = await EventRegistration.create({
      eventSlug: COMMAND_THE_ROOM_EVENT.slug,
      eventTitle: COMMAND_THE_ROOM_EVENT.title,
      firstName,
      lastName,
      email,
      phone,
      amount: COMMAND_THE_ROOM_EVENT.amount,
      currency: COMMAND_THE_ROOM_EVENT.currency,
      paymentReference: reference,
      paystackAccessCode: payment.access_code,
      paystackAuthorizationUrl: payment.authorization_url,
      paymentStatus: "pending",
    });

    return ok({
      authorizationUrl: payment.authorization_url,
      reference: payment.reference,
      registration: sanitizeEventRegistration(registration),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Paystack is not configured.") {
      return fail("Paystack is not configured.", 503);
    }

    return handleRouteError(error);
  }
}
