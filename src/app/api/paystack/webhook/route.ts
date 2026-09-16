import { createHmac, timingSafeEqual } from "crypto";
import { after, NextResponse } from "next/server";
import { connectToDatabase } from "../../../../lib/db";
import {
  COMMAND_THE_ROOM_EVENT,
  markEventRegistrationPaid,
} from "../../../../lib/event-registration";
import {
  markPersonalBrandingWorkshopTicketPaid,
  sendPersonalBrandingWorkshopTicketConfirmationIfNeeded,
} from "../../../../lib/event-ticketing";
import { PERSONAL_BRANDING_WORKSHOP } from "../../../../lib/events/personal-branding-workshop";
import { sendPaymentConfirmationEmailIfNeeded } from "../../../../lib/payment-confirmation";
import type { PaystackWebhookEvent } from "../../../../lib/paystack";
import {
  buildPaymentActivation,
  verifyPaystackTransaction,
} from "../../../../lib/programs";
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

  if (metadataEventSlug === PERSONAL_BRANDING_WORKSHOP.slug) {
    const amountMatches =
      transaction.currency === PERSONAL_BRANDING_WORKSHOP.currency &&
      transaction.amount === PERSONAL_BRANDING_WORKSHOP.amount * 100;

    if (!amountMatches || !transaction.reference || !customerEmail) {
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

  if (!user.paymentStatus || user.accessStatus === "expired") {
    user.set(buildPaymentActivation(user));
    await user.save();
  }

  if (!user.paymentConfirmationEmailSent) {
    const origin = new URL(request.url).origin;
    await sendPaymentConfirmationEmailIfNeeded({
      user,
      dashboardUrl: `${origin}/dashboard`,
    });
  }

  return NextResponse.json({ success: true });
}
