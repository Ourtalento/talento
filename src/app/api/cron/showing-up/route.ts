import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../../lib/db";
import { runShowingUpJobs } from "../../../../lib/showing-up-cron";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Daily (see vercel.json): deletes proof files reviewed over 24 hours ago and
// reminds people of mentor calls in the next day. Proof files are also cleared
// whenever proofs are listed, so none outlive their 24 hours by much.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }
  try {
    await connectToDatabase();
    const result = await runShowingUpJobs();
    console.log("Showing-up jobs", result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Showing-up jobs failed", error);
    return NextResponse.json({ success: false, message: "Showing-up jobs failed." }, { status: 500 });
  }
}
