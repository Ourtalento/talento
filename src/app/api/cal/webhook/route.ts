import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { applyCalBooking, type CalWebhookBody } from "../../../../lib/consulting";
import { confirmCalBooking } from "../../../../lib/booking-confirmations";
import { connectToDatabase } from "../../../../lib/db";
import { applyCalMentorBooking } from "../../../../lib/mentor-cal-webhook";

export const runtime = "nodejs";

function hasValidCalSignature(rawBody: string, signature: string | null) {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  if (!secret || !signature) return false;

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const received = Buffer.from(signature, "hex");
  const wanted = Buffer.from(expected, "hex");
  return received.length === wanted.length && timingSafeEqual(received, wanted);
}

/** cal.com webhook: BOOKING_CREATED, BOOKING_RESCHEDULED and BOOKING_CANCELLED. */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!hasValidCalSignature(rawBody, request.headers.get("x-cal-signature-256"))) {
    return NextResponse.json({ success: false, message: "Invalid signature." }, { status: 401 });
  }

  let body: CalWebhookBody;
  try {
    body = JSON.parse(rawBody) as CalWebhookBody;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid payload." }, { status: 400 });
  }

  // cal.com sends a ping when the webhook is first saved.
  if (body.triggerEvent === "PING") return NextResponse.json({ success: true });

  await connectToDatabase();
  // Mentor calls booked in the app first; anything else is a programme session.
  const mentorResult = await applyCalMentorBooking(body);
  const result = mentorResult ?? (await applyCalBooking(body));
  if (!result.handled) {
    console.warn("cal.com booking not applied", result);
  }
  // App calls are confirmed when booked in the app. Anything booked on a
  // cal.com page (programme sessions, the free call) gets the Ourtalento
  // confirmation here, by email and push.
  const isNew = body.triggerEvent === "BOOKING_CREATED" || body.triggerEvent === "BOOKING_RESCHEDULED";
  if (!mentorResult && isNew && body.payload) {
    await confirmCalBooking(body.payload, body.triggerEvent === "BOOKING_RESCHEDULED").catch((error) =>
      console.error("cal.com booking confirmation failed", error)
    );
  }
  // Always acknowledge, so cal.com does not retry bookings we chose to ignore.
  return NextResponse.json({ success: true, ...result });
}
