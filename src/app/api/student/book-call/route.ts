import { NextResponse } from "next/server";
import { canAccessBookCall } from "../../../../lib/programs";
import { getCurrentUserDocument } from "../../../../lib/server-auth";

const CALENDLY_URL =
  process.env.NEXT_PUBLIC_CALENDLY_URL ?? "https://calendly.com/";

export async function GET() {
  const user = await getCurrentUserDocument();

  if (!user || user.role !== "student") {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    );
  }

  if (!canAccessBookCall(user)) {
    return NextResponse.json(
      { success: false, message: "Book a Call is available after payment." },
      { status: 403 }
    );
  }

  return NextResponse.redirect(CALENDLY_URL);
}
