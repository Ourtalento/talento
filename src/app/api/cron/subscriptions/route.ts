import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../../lib/db";
import { runSubscriptionMaintenance } from "../../../../lib/subscriptions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called daily by Vercel Cron (see vercel.json). Vercel sends
// `Authorization: Bearer <CRON_SECRET>` when CRON_SECRET is set.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectToDatabase();
    const result = await runSubscriptionMaintenance();
    console.log("Subscription maintenance", result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Subscription maintenance failed", error);
    return NextResponse.json(
      { success: false, message: "Subscription maintenance failed." },
      { status: 500 }
    );
  }
}
