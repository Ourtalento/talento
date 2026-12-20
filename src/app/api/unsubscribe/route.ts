import { NextResponse } from "next/server";
import { connectToDatabase } from "../../../lib/db";
import { emailFromUnsubscribeToken, unsubscribeEmail } from "../../../lib/email-optout";
import { fail, ok } from "../../../lib/http";

export const dynamic = "force-dynamic";

/**
 * Unsubscribes an address from announcement emails. Mail apps call this
 * directly (one-click unsubscribe); the /unsubscribe page posts its form here.
 * Only POST changes anything, so link scanners that open GET links can't.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const fromForm = (request.headers.get("content-type") ?? "").includes("form");
  let token = url.searchParams.get("t") ?? "";
  if (!token && fromForm) token = String((await request.formData()).get("t") ?? "");

  const email = emailFromUnsubscribeToken(token);
  if (!email) {
    return fromForm ? NextResponse.redirect(new URL("/unsubscribe?error=1", url), 303) : fail("This link isn't valid.", 400);
  }

  await connectToDatabase();
  await unsubscribeEmail(email);
  return fromForm ? NextResponse.redirect(new URL("/unsubscribe?done=1", url), 303) : ok({ unsubscribed: true });
}
