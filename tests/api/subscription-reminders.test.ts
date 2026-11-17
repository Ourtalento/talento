jest.mock("../../src/lib/mailer", () => ({ sendSubscriptionReminderEmail: jest.fn() }));
jest.mock("../../src/models/User", () => ({ User: {} }));

import {
  getDaysUntilExpiry,
  getDueReminder,
  isInRenewalWindow,
} from "../../src/lib/subscriptions";

// 08:00 WAT on 17 Nov 2026, when the daily cron runs.
const now = new Date("2026-11-17T07:00:00Z");
const endsOn = (iso: string) => ({ accessEndDate: iso });

describe("days until expiry (Lagos calendar days)", () => {
  test.each([
    ["2026-11-27T19:47:00Z", 10],
    ["2026-11-24T10:00:00Z", 7],
    ["2026-11-20T10:00:00Z", 3],
    ["2026-11-18T22:30:00Z", 1],
    // 23:30 UTC on 17 Nov is 00:30 WAT on 18 Nov.
    ["2026-11-17T23:30:00Z", 1],
    ["2026-11-17T20:00:00Z", 0],
    ["2026-11-16T20:00:00Z", -1],
  ])("%s -> %i", (iso, days) => {
    expect(getDaysUntilExpiry(endsOn(iso), now)).toBe(days);
  });

  test("no end date", () => {
    expect(getDaysUntilExpiry({}, now)).toBeNull();
  });
});

describe("which reminder is due", () => {
  test.each([
    [10, "10_days"],
    [7, "7_days"],
    [3, "3_days"],
    [1, "1_day"],
    [0, "expires_today"],
  ] as const)("%i days left sends %s", (days, cadence) => {
    expect(getDueReminder(days)?.cadence).toBe(cadence);
  });

  test("nothing outside the window or after expiry", () => {
    expect(getDueReminder(11)).toBeNull();
    expect(getDueReminder(30)).toBeNull();
    expect(getDueReminder(-1)).toBeNull();
    expect(getDueReminder(null)).toBeNull();
  });

  test("between reminders, nothing new once the last one was sent", () => {
    expect(getDueReminder(9, ["10_days"])).toBeNull();
    expect(getDueReminder(5, ["10_days", "7_days"])).toBeNull();
  });

  test("never sends the same reminder twice", () => {
    expect(getDueReminder(7, ["10_days", "7_days"])).toBeNull();
  });

  test("a missed run sends only the most urgent reminder and skips older ones", () => {
    expect(getDueReminder(6, [])).toEqual({
      cadence: "7_days",
      markSent: ["10_days", "7_days"],
    });
    expect(getDueReminder(2, ["10_days"])).toEqual({
      cadence: "3_days",
      markSent: ["10_days", "7_days", "3_days"],
    });
  });
});

describe("renewal window", () => {
  test("opens 10 days before expiry", () => {
    expect(isInRenewalWindow(endsOn("2026-11-27T19:47:00Z"), now)).toBe(true);
    expect(isInRenewalWindow(endsOn("2026-11-28T19:47:00Z"), now)).toBe(false);
    expect(isInRenewalWindow(endsOn("2026-11-10T10:00:00Z"), now)).toBe(true);
  });
});
