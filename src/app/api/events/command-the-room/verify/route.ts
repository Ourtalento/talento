import { connectToDatabase } from "../../../../../lib/db";
import {
  COMMAND_THE_ROOM_EVENT,
  markEventRegistrationPaid,
  sanitizeEventRegistration,
  sendEventRegistrationConfirmationIfNeeded,
} from "../../../../../lib/event-registration";
import { fail, handleRouteError, ok } from "../../../../../lib/http";
import { verifyPaystackPayment } from "../../../../../lib/paystack";
import { EventRegistration } from "../../../../../models/EventRegistration";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reference = String(body.reference ?? "").trim();
    if (!reference) return fail("Payment reference is required.");

    await connectToDatabase();

    const registration = await EventRegistration.findOne({
      paymentReference: reference,
      eventSlug: COMMAND_THE_ROOM_EVENT.slug,
    });

    if (!registration) return fail("Registration was not found.", 404);

    if (registration.paymentStatus === "paid") {
      await sendEventRegistrationConfirmationIfNeeded(registration);

      return ok({
        paymentStatus: "paid",
        registration: sanitizeEventRegistration(registration),
      });
    }

    const transaction = await verifyPaystackPayment(reference);
    const metadata = transaction.metadata ?? {};
    const amountMatches =
      transaction.currency === COMMAND_THE_ROOM_EVENT.currency &&
      transaction.amount === COMMAND_THE_ROOM_EVENT.amount * 100;
    const eventMatches = metadata.eventSlug === COMMAND_THE_ROOM_EVENT.slug;
    const emailMatches =
      transaction.customer?.email?.toLowerCase() ===
      registration.email.toLowerCase();

    if (
      transaction.status !== "success" ||
      !amountMatches ||
      !eventMatches ||
      !emailMatches
    ) {
      registration.paymentStatus = "failed";
      await registration.save();
      return fail("Payment could not be verified.", 400);
    }

    const result = await markEventRegistrationPaid({ reference });

    return ok({
      paymentStatus: "paid",
      registration: result
        ? sanitizeEventRegistration(result.registration)
        : sanitizeEventRegistration(registration),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Paystack is not configured.") {
      return fail("Paystack is not configured.", 503);
    }

    return handleRouteError(error);
  }
}
