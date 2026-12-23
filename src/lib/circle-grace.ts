const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Days a Growth Circle member keeps access after their membership ends, so
 * they have time to renew. After that the Growth Circle, its community, tasks
 * and calls close until they pay again.
 */
export const CIRCLE_GRACE_DAYS = 10;

/** Memberships that ended after this moment are still in their grace days. */
export function graceStart(now = new Date()) {
  return new Date(now.getTime() - CIRCLE_GRACE_DAYS * DAY_MS);
}

/** When access really closes for a membership ending at `accessEndsAt`. */
export function accessClosesAt(accessEndsAt: Date) {
  return new Date(accessEndsAt.getTime() + CIRCLE_GRACE_DAYS * DAY_MS);
}
