import { createHmac, timingSafeEqual } from "crypto";
import { after, NextResponse } from "next/server";
import { applyCataloguePayment, isCatalogueTransaction } from "../../../../lib/catalogue/checkout";
import { applyOfferPayment, isOfferTransaction } from "../../../../lib/consulting";
import { connectToDatabase } from "../../../../lib/db";
import { sendOfferPaymentEmailIfNeeded } from "../../../../lib/offer-payments";
import {
  COMMAND_THE_ROOM_EVENT,
  markEventRegistrationPaid,
} from "../../../../lib/event-registration";
import {
  isWorkshopPaymentAmountValid,
  markPersonalBrandingWorkshopTicketPaid,
  sendPersonalBrandingWorkshopTicketConfirmationIfNeeded,
} from "../../../../lib/event-ticketing";
import { PERSONAL_BRANDING_WORKSHOP } from "../../../../lib/events/personal-branding-workshop";
import {
  applyMembershipPayment,
  sendPaymentConfirmationEmailIfNeeded,
} from "../../../../lib/payment-confirmation";
import { getSiteUrl } from "../../../../lib/subscriptions";
import type { PaystackWebhookEvent } from "../../../../lib/paystack";
import { verifyPaystackTransaction } from "../../../../lib/programs";
import { User } from "../../../../models/User";

export const runtime = "nodejs";

function hasValidPaystackSignature(rawBody: string, signature: string | null) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey || !signature) return false;

  const expected = createHmac("sha512", secretKey).update(rawBody).digest("hex");
  const signatureBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  return (
    signatureBuffer.length === expectedBuffer.length &&
    timingSafeEqual(signatureBuffer, expectedBuffer)
  );
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!hasValidPaystackSignature(rawBody, signature)) {
    return NextResponse.json(
      { success: false, message: "Invalid signature." },
      { status: 401 }
    );
  }

  let event: PaystackWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaystackWebhookEvent;
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid payload." },
      { status: 400 }
    );
  }

  if (event.event !== "charge.success") {
    return NextResponse.json({ success: true, ignored: true });
  }

  const transaction = event.data;
  const metadataEventSlug = transaction?.metadata?.eventSlug;
  const metadataUserId = transaction?.metadata?.userId;
  const customerEmail = transaction?.customer?.email?.toLowerCase();

  if (
    !transaction ||
    transaction.status !== "success" ||
    (!metadataUserId && !customerEmail)
  ) {
    return NextResponse.json({ success: true, ignored: true });
  }

  await connectToDatabase();

  // App catalogue: event tickets, Library items and merch.
  if (isCatalogueTransaction(transaction)) {
    const result = await applyCataloguePayment(transaction);
    if (!result.ok) {
      if (result.reason === "order_not_found") return NextResponse.json({ success: true, ignored: true });
      return NextResponse.json({ success: false, message: `Catalogue payment not applied: ${result.reason}.` }, { status: 400 });
    }
    return NextResponse.json({ success: true, applied: result.applied });
  }

  // Consulting offers (Brand Audit, Brand Build).
  if (isOfferTransaction(transaction)) {
    const result = await applyOfferPayment(transaction);
    if (!result.ok) {
      // An order we don't know (e.g. another environment sharing the key) is
      // acknowledged so Paystack stops retrying; anything else is an error.
      if (result.reason === "order_not_found") {
        return NextResponse.json({ success: true, ignored: true });
      }
      return NextResponse.json(
        { success: false, message: `Offer payment not applied: ${result.reason}.` },
        { status: 400 }
      );
    }
    if (result.applied) {
      after(async () => {
        await sendOfferPaymentEmailIfNeeded(result);
      });
    }
    return NextResponse.json({ success: true, applied: result.applied });
  }

  if (metadataEventSlug === PERSONAL_BRANDING_WORKSHOP.slug) {
    if (
      !isWorkshopPaymentAmountValid(transaction) ||
      !transaction.reference ||
      !customerEmail
    ) {
      return NextResponse.json(
        { success: false, message: "Workshop payment details do not match." },
        { status: 400 }
      );
    }

    // Persist the paid state before acknowledging Paystack. QR rendering and
    // SMTP delivery are intentionally deferred so a slow mail server cannot
    // cause Paystack to retry an otherwise valid charge.success webhook.
    const result = await markPersonalBrandingWorkshopTicketPaid({
      reference: transaction.reference,
      expectedEmail: customerEmail,
      expectedTicketId: transaction.metadata?.ticketId,
      sendEmail: false,
    });

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          message: "Workshop ticket registration was not found.",
        },
        { status: 404 }
      );
    }

    const ticketId = String(result.ticket.ticketId);
    if (!result.ticket.confirmationEmailSent) {
      after(async () => {
        try {
          await sendPersonalBrandingWorkshopTicketConfirmationIfNeeded(ticketId);
        } catch (error) {
          console.error(
            `Deferred workshop ticket email failed for ${ticketId}`,
            error
          );
        }
      });
    }

    return NextResponse.json({
      success: true,
      emailSent: Boolean(result.ticket.confirmationEmailSent),
      emailQueued: !result.ticket.confirmationEmailSent,
    });
  }

  if (metadataEventSlug === COMMAND_THE_ROOM_EVENT.slug) {
    const amountMatches =
      transaction.currency === COMMAND_THE_ROOM_EVENT.currency &&
      transaction.amount === COMMAND_THE_ROOM_EVENT.amount * 100;

    if (!amountMatches || !transaction.reference) {
      return NextResponse.json(
        { success: false, message: "Event payment details do not match." },
        { status: 400 }
      );
    }

    await markEventRegistrationPaid({
      reference: transaction.reference,
    });

    return NextResponse.json({ success: true });
  }

  const user = metadataUserId
    ? await User.findById(metadataUserId)
    : await User.findOne({ email: customerEmail });

  if (!user || user.role !== "student") {
    return NextResponse.json({ success: true, ignored: true });
  }

  const paymentValid = verifyPaystackTransaction(
    {
      amount: transaction.amount ?? 0,
      requested_amount: transaction.requested_amount,
      currency: transaction.currency ?? "",
      metadata: transaction.metadata,
    },
    user
  );

  if (!paymentValid) {
    return NextResponse.json(
      {
        success: false,
        message: "Payment details do not match the student plan.",
      },
      { status: 400 }
    );
  }

  if (!transaction.reference) {
    return NextResponse.json(
      { success: false, message: "Payment reference is missing." },
      { status: 400 }
    );
  }

  const applied = await applyMembershipPayment({
    userId: user._id.toString(),
    reference: transaction.reference,
    paidAt: transaction.paid_at,
  });

  if (applied && !applied.user.paymentConfirmationEmailSent) {
    await sendPaymentConfirmationEmailIfNeeded({
      user: applied.user,
      dashboardUrl: `${getSiteUrl()}/dashboard`,
      renewal: applied.renewal,
    });
  }

  return NextResponse.json({ success: true });
}
