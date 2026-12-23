import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../../lib/db";
import { sendEveningNudges } from "../../../../lib/task-nudges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Daily at 8 PM Lagos (see vercel.json): a push to members with tasks still open today.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  try {
    await connectToDatabase();
    const result = await sendEveningNudges();
    console.log("Evening nudges", result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Evening nudges failed", error);
    return NextResponse.json({ success: false, message: "Evening nudges failed." }, { status: 500 });
  }
}
