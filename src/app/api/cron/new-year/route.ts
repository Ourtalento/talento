import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../../lib/db";
import { sendNewYearGreeting } from "../../../../lib/task-nudges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Midnight Lagos on 1 January (see vercel.json): a Happy New Year push to everyone on the app.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  try {
    await connectToDatabase();
    const result = await sendNewYearGreeting();
    console.log("New Year greeting", result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("New Year greeting failed", error);
    return NextResponse.json({ success: false, message: "New Year greeting failed." }, { status: 500 });
  }
}
