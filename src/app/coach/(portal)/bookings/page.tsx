import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingsCalendar } from "../../../../components/admin/BookingsCalendar";
import { calendarBookings } from "../../../../lib/admin-bookings";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";

export const metadata: Metadata = { title: "Bookings" };
export const dynamic = "force-dynamic";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Midnight in Lagos (UTC+1, no daylight saving) on that calendar day. */
const lagosMidnight = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - HOUR);
const key = (date: Date) => new Date(date.getTime() + HOUR).toISOString().slice(0, 10);
const monthKey = (y: number, m: number) => {
  const date = new Date(Date.UTC(y, m, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
};

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ month?: string; booking?: string }> }) {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const { month, booking } = await searchParams;

  const today = key(new Date());
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  const year = match ? Number(match[1]) : Number(today.slice(0, 4));
  const monthIndex = match ? Math.min(11, Math.max(0, Number(match[2]) - 1)) : Number(today.slice(5, 7)) - 1;

  // The grid runs Monday to Sunday, from the week the month starts to the week it ends.
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const last = new Date(Date.UTC(year, monthIndex + 1, 0));
  const lead = (first.getUTCDay() + 6) % 7;
  const tail = 6 - ((last.getUTCDay() + 6) % 7);
  const from = lagosMidnight(year, monthIndex, 1 - lead);
  const to = lagosMidnight(year, monthIndex, last.getUTCDate() + tail + 1);
  const days: string[] = [];
  for (let t = from.getTime(); t < to.getTime(); t += DAY) days.push(key(new Date(t)));

  const bookings = await calendarBookings(from, to);
  return (
    <BookingsCalendar
      bookings={bookings}
      initialBooking={booking}
      month={monthKey(year, monthIndex)}
      days={days}
      today={today}
      prevMonth={monthKey(year, monthIndex - 1)}
      nextMonth={monthKey(year, monthIndex + 1)}
      monthLabel={first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}
    />
  );
}
