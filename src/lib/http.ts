import { NextResponse } from "next/server";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { success: false, message, details },
    { status }
  );
}

export function handleRouteError(error: unknown) {
  if (error instanceof Error) {
    return fail(error.message, 500);
  }

  return fail("An unexpected error occurred.", 500);
}
