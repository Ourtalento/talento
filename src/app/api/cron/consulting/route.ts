import { NextResponse } from "next/server";
import { runConsultingReminders } from "../../../../lib/consulting-emails";
import { connectToDatabase } from "../../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Daily (see vercel.json): Brand Build instalment reminders and audit credit
// expiry nudges. Authorised the same way as the subscriptions cron.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectToDatabase();
    const result = await runConsultingReminders();
    console.log("Consulting reminders", result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Consulting reminders failed", error);
    return NextResponse.json({ success: false, message: "Consulting reminders failed." }, { status: 500 });
  }
}
