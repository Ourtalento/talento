import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../../lib/db";
import { sendPaymentConfirmationEmail } from "../../../../lib/mailer";
import type { PaystackWebhookEvent } from "../../../../lib/paystack";
import {
  buildPaymentActivation,
  getPaystackBillablePlan,
  getSelectedPlanType,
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
    return NextResponse.json({ success: false, message: "Invalid signature." }, { status: 401 });
  }

  let event: PaystackWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaystackWebhookEvent;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid payload." }, { status: 400 });
  }

  if (event.event !== "charge.success") {
    return NextResponse.json({ success: true, ignored: true });
  }

  const transaction = event.data;
  const metadataUserId = transaction?.metadata?.userId;
  const metadataPlanType = transaction?.metadata?.planType ?? transaction?.metadata?.program;
  const customerEmail = transaction?.customer?.email?.toLowerCase();

  if (!transaction || transaction.status !== "success" || (!metadataUserId && !customerEmail)) {
    return NextResponse.json({ success: true, ignored: true });
  }

  await connectToDatabase();

  const user = metadataUserId
    ? await User.findById(metadataUserId)
    : await User.findOne({ email: customerEmail });

  if (!user || user.role !== "student") {
    return NextResponse.json({ success: true, ignored: true });
  }

  const planType = getSelectedPlanType(user);
  const expectedPricing = getPaystackBillablePlan(user);
  const amountMatches =
    transaction.currency === expectedPricing.chargeCurrency &&
    transaction.amount === expectedPricing.chargeAmount * 100;

  if (metadataPlanType !== planType || !amountMatches) {
    return NextResponse.json(
      { success: false, message: "Payment details do not match the student plan." },
      { status: 400 }
    );
  }

  if (!user.paymentStatus || user.accessStatus === "expired") {
    user.set(buildPaymentActivation(user));
    await user.save();

    const origin = new URL(request.url).origin;
    await sendPaymentConfirmationEmail({
      email: user.email,
      firstName: user.firstName,
      program: planType ?? "monthly",
      country: user.selectedCountry || user.country || "DEFAULT",
      dashboardUrl: `${origin}/dashboard`,
    });
  }

  return NextResponse.json({ success: true });
}
