import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { applyCalBooking, type CalWebhookBody } from "../../../../lib/consulting";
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
  const result = (await applyCalMentorBooking(body)) ?? (await applyCalBooking(body));
  if (!result.handled) {
    console.warn("cal.com booking not applied", result);
  }
  // Always acknowledge, so cal.com does not retry bookings we chose to ignore.
  return NextResponse.json({ success: true, ...result });
}
