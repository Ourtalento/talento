import { NextResponse } from "next/server";
import { AppApiError } from "./app-auth";
import { fail } from "./http";
import { BookingError } from "./booking-slots";
import { TeamActionError } from "./showing-up-admin";

/**
 * Error responses for the mobile app API. Same `{ success, message, details }`
 * shape as the rest of the site, with the right status code, and no internal
 * error text leaked to the phone.
 */
export function handleAppError(error: unknown) {
  if (error instanceof AppApiError) return fail(error.message, error.status, error.details);
  if (error instanceof TeamActionError) return fail(error.message, error.status);
  if (error instanceof BookingError) return fail(error.message, error.status);
  if (error instanceof SyntaxError) return fail("The request body is not valid JSON.", 400);
  console.error("App API error", error);
  return fail("Something went wrong. Try again.", 500);
}

/** Reads a JSON body as a plain object, or an empty one. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (!text) return {};
  const parsed = JSON.parse(text);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}
