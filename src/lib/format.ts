const TZ = "Africa/Lagos";

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
}

export function formatShortDate(value: string | Date | null | undefined) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: TZ });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  });
}

/** Whole days from now until `value` (Lagos calendar days are close enough here). */
export function daysUntil(value: string | Date | null | undefined, now = new Date()) {
  if (!value) return null;
  return Math.ceil((new Date(value).getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
}
