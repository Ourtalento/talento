/**
 * cal.com API v2, used behind the scenes for mentor calls booked in the app:
 * cal.com keeps the mentor's calendar, makes the Google Meet link and sends
 * invites and reminders; our screens show the times and do the booking.
 * Needs CAL_API_KEY (cal.com → Settings → Developer → API keys).
 */
// CAL_API_URL is only for pointing tests at a stand-in.
const CAL_API = process.env.CAL_API_URL || "https://api.cal.com/v2";
const SLOTS_VERSION = "2024-09-04";
const BOOKINGS_VERSION = "2024-08-13";

export class CalUnavailableError extends Error {}

export function isCalConfigured() {
  return Boolean(process.env.CAL_API_KEY);
}

async function call<T>(path: string, version: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.CAL_API_KEY;
  if (!key) throw new CalUnavailableError("cal.com is not configured.");
  const response = await fetch(`${CAL_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "cal-api-version": version,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = (await response.json().catch(() => null)) as { status?: string; data?: T; error?: { message?: string } } | null;
  if (!response.ok || body?.status !== "success") {
    throw new Error(body?.error?.message ?? `cal.com request failed (${response.status}).`);
  }
  return body.data as T;
}

/** Open start times for an event type between two days, as ISO strings, by day. */
export async function getCalSlots(eventTypeId: number, start: string, end: string, timeZone = "Africa/Lagos") {
  const params = new URLSearchParams({ eventTypeId: String(eventTypeId), start, end, timeZone });
  const data = await call<Record<string, { start: string }[]>>(`/slots?${params}`, SLOTS_VERSION);
  return Object.values(data ?? {})
    .flat()
    .map((slot) => new Date(slot.start).toISOString())
    .sort();
}

export type CalBooking = { uid: string; start: string; end: string; meetingUrl?: string; location?: string };

export async function createCalBooking(input: {
  eventTypeId: number;
  start: string;
  attendee: { name: string; email: string; timeZone?: string };
  metadata?: Record<string, string>;
}) {
  return call<CalBooking>("/bookings", BOOKINGS_VERSION, {
    method: "POST",
    body: JSON.stringify({
      eventTypeId: input.eventTypeId,
      start: input.start,
      attendee: { timeZone: "Africa/Lagos", language: "en", ...input.attendee },
      metadata: input.metadata ?? {},
    }),
  });
}

export async function cancelCalBooking(uid: string, reason = "Cancelled in the Ourtalento app") {
  return call<unknown>(`/bookings/${encodeURIComponent(uid)}/cancel`, BOOKINGS_VERSION, {
    method: "POST",
    body: JSON.stringify({ cancellationReason: reason }),
  });
}

export async function rescheduleCalBooking(uid: string, start: string) {
  return call<CalBooking>(`/bookings/${encodeURIComponent(uid)}/reschedule`, BOOKINGS_VERSION, {
    method: "POST",
    body: JSON.stringify({ start, reschedulingReason: "Moved in the Ourtalento app" }),
  });
}

/** The video link cal.com made, wherever it put it. */
export function calMeetingUrl(booking: CalBooking) {
  if (booking.meetingUrl) return booking.meetingUrl;
  return booking.location?.startsWith("http") ? booking.location : "";
}
