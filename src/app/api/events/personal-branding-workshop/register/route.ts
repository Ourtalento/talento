import { connectToDatabase } from "../../../../../lib/db";
import {
  createTicketId,
  createTicketPaymentReference,
  validateTicketRegistrationInput,
} from "../../../../../lib/event-ticketing";
import { PERSONAL_BRANDING_WORKSHOP } from "../../../../../lib/events/personal-branding-workshop";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import {
  hasPaystackConfig,
  initializePaystackPayment,
} from "../../../../../lib/paystack";
import { EventTicket } from "../../../../../models/EventTicket";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail("Invalid registration request.", 400);
    }

    const validation = validateTicketRegistrationInput(body);
    if (!validation.value) {
      return fail(
        "Please correct the highlighted registration details.",
        422,
        validation.errors
      );
    }

    if (!hasPaystackConfig()) {
      return fail("Online payment is temporarily unavailable.", 503);
    }

    await connectToDatabase();

    const ticketId = createTicketId();
    const paymentReference = createTicketPaymentReference();
    const registration = await EventTicket.create({
      eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
      eventName: PERSONAL_BRANDING_WORKSHOP.name,
      eventDate: PERSONAL_BRANDING_WORKSHOP.dateLabel,
      userName: validation.value.name,
      email: validation.value.email,
      phoneNumber: validation.value.phoneNumber,
      ticketId,
      amountDue: PERSONAL_BRANDING_WORKSHOP.amount,
      amountPaid: 0,
      currency: PERSONAL_BRANDING_WORKSHOP.currency,
      paymentReference,
      paymentStatus: "pending",
    });

    const callbackUrl = new URL(
      `/events/${PERSONAL_BRANDING_WORKSHOP.slug}/success`,
      request.url
    );
    callbackUrl.searchParams.set("reference", paymentReference);

    try {
      const payment = await initializePaystackPayment({
        email: registration.email,
        amount: PERSONAL_BRANDING_WORKSHOP.amount,
        currency: PERSONAL_BRANDING_WORKSHOP.currency,
        reference: paymentReference,
        callbackUrl: callbackUrl.toString(),
        metadata: {
          eventSlug: PERSONAL_BRANDING_WORKSHOP.slug,
          eventName: PERSONAL_BRANDING_WORKSHOP.name,
          ticketId,
          registrationId: String(registration._id),
        },
      });

      registration.paystackAccessCode = payment.access_code;
      registration.paystackAuthorizationUrl = payment.authorization_url;
      await registration.save();

      return ok(
        {
          authorizationUrl: payment.authorization_url,
          reference: paymentReference,
          ticketId,
        },
        201
      );
    } catch (error) {
      registration.paymentStatus = "failed";
      await registration.save();
      console.error("Workshop Paystack initialization failed", error);

      if (
        error instanceof Error &&
        error.message === "Paystack is not configured."
      ) {
        return fail("Online payment is temporarily unavailable.", 503);
      }

      return fail(
        "We could not start the payment. No charge was made. Please try again.",
        502
      );
    }
  } catch (error) {
    return handleRouteError(error);
  }
}
