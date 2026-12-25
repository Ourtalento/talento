import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../../../lib/db";
import { CHECK_IN_SLOTS, sendCheckIns, type CheckInSlot } from "../../../../../lib/task-nudges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Daily at 12, 3, 6 and 9 PM Lagos (see vercel.json): a push to members with tasks still open today.
export async function GET(request: Request, { params }: { params: Promise<{ slot: string }> }) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  const { slot } = await params;
  if (!CHECK_IN_SLOTS.includes(slot as CheckInSlot)) {
    return NextResponse.json({ success: false, message: "Unknown check-in." }, { status: 404 });
  }
  try {
    await connectToDatabase();
    const result = await sendCheckIns(slot as CheckInSlot);
    console.log(`Check-ins (${slot})`, result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error(`Check-ins (${slot}) failed`, error);
    return NextResponse.json({ success: false, message: "Check-ins failed." }, { status: 500 });
  }
}
