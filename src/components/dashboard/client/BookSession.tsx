"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Day = { day: string; slots: string[] };
type Props = {
  engagementId: string;
  /** Moving an existing session instead of booking a new one. */
  booking?: { id: string; startsAt: string } | null;
};

const LAGOS = "Africa/Lagos";
const pad = (n: number) => String(n).padStart(2, "0");
const monthStart = (key: string) => `${key}-01`;
const shiftMonth = (key: string, by: number) => {
  const [y, m] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
};
const lastDay = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return `${key}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
};
const lagosToday = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);

/**
 * Our own booking calendar for programme sessions: days with free times are
 * marked, full or closed days are greyed out. Times show in the visitor's
 * own timezone, with Lagos time beside them.
 */
export function BookSession({ engagementId, booking }: Props) {
  const today = lagosToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [days, setDays] = useState<Day[] | null>(null);
  const [info, setInfo] = useState<{ name: string; minutes: number } | null>(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"booked" | "moved" | "cancelled" | null>(null);
  const zone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

  useEffect(() => {
    let live = true;
    setDays(null);
    const from = month === today.slice(0, 7) ? today : monthStart(month);
    fetch(`/api/student/engagements/${engagementId}/booking?from=${from}&to=${lastDay(month)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!live) return;
        if (!data.success) return setError(data.message ?? "Couldn’t load the calendar.");
        setInfo({ name: data.data.name, minutes: data.data.minutes });
        setDays(data.data.days);
      })
      .catch(() => live && setError("Couldn’t load the calendar. Check your connection."));
    return () => {
      live = false;
    };
  }, [engagementId, month, today]);

  const byDay = new Map((days ?? []).map((d) => [d.day, d.slots]));
  const [y, m] = month.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`)];
  const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const localTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const lagosTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: LAGOS });
  const longDate = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });

  async function submit(body: Record<string, unknown>, url: string, method: string, outcome: "booked" | "moved" | "cancelled") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!data.success) throw new Error(data.message ?? "Something went wrong.");
      setDone(outcome);
    } catch (e) {
      setError((e as Error).message);
      // Someone may have taken the time: refresh the calendar.
      setMonth((current) => current);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 rounded-[1.75rem] bg-ink-900 p-8 ring-1 ring-gold/30">
        <p className="text-xl font-semibold text-bone">
          {done === "cancelled" ? "Session cancelled." : done === "moved" ? "Session moved." : "You’re booked in."}
        </p>
        <p className="text-ash">
          {done === "cancelled"
            ? "We’ve emailed you. Book a new time whenever you’re ready."
            : `${longDate(slot!)} at ${localTime(slot!)}. We’ve emailed you a calendar invite with the link to join.`}
        </p>
        <Link href="/dashboard/sessions" className="inline-flex h-11 items-center rounded-full bg-gold px-5 text-sm font-medium text-on-gold hover:bg-gold-bright">
          See my sessions
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="rounded-[1.75rem] bg-ink-900 p-5 ring-1 ring-white/10 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous month"
            disabled={month <= today.slice(0, 7)}
            onClick={() => setMonth(shiftMonth(month, -1))}
            className="grid size-10 place-items-center rounded-full ring-1 ring-white/15 disabled:opacity-30"
          >
            <ChevronLeft className="size-4" />
          </button>
          <p className="font-semibold text-bone">{label}</p>
          <button
            type="button"
            aria-label="Next month"
            disabled={month >= shiftMonth(today.slice(0, 7), 2)}
            onClick={() => setMonth(shiftMonth(month, 1))}
            className="grid size-10 place-items-center rounded-full ring-1 ring-white/15 disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-ash">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
          {cells.map((day, i) => {
            if (!day) return <span key={`blank-${i}`} />;
            const open = (byDay.get(day) ?? []).length > 0;
            const selected = picked === day;
            return (
              <button
                key={day}
                type="button"
                disabled={!open}
                onClick={() => {
                  setPicked(day);
                  setSlot(null);
                }}
                className={`relative aspect-square rounded-xl text-sm transition ${
                  selected ? "bg-gold font-semibold text-on-gold" : open ? "bg-gold/10 text-bone ring-1 ring-gold/30 hover:bg-gold/20" : "text-smoke/50"
                }`}
              >
                {Number(day.slice(8))}
                {open && !selected ? <span className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-gold" /> : null}
              </button>
            );
          })}
        </div>
        {days === null && !error ? <p className="mt-4 text-sm text-ash">Loading free times…</p> : null}
        {days && !days.some((d) => d.slots.length) ? <p className="mt-4 text-sm text-ash">No free times this month. Try the next one.</p> : null}
        <p className="mt-4 text-xs text-smoke">Times show in your timezone ({zone}). Gold days have free times.</p>
      </div>

      <div className="space-y-4">
        {info ? (
          <div className="rounded-[1.75rem] bg-ink-900 p-5 ring-1 ring-white/10">
            <p className="text-xs uppercase tracking-[0.2em] text-gold">{booking ? "Move your session" : "Book a session"}</p>
            <p className="mt-2 text-bone">{info.name}</p>
            <p className="text-sm text-ash">{info.minutes} minutes, on a video call</p>
            {booking ? <p className="mt-2 text-sm text-ash">Now: {longDate(booking.startsAt)} at {localTime(booking.startsAt)}</p> : null}
          </div>
        ) : null}
        {picked ? (
          <div className="space-y-3 rounded-[1.75rem] bg-ink-900 p-5 ring-1 ring-white/10">
            <p className="text-sm text-bone">{longDate(`${picked}T12:00:00Z`)}</p>
            <div className="grid grid-cols-2 gap-2">
              {(byDay.get(picked) ?? []).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlot(s)}
                  className={`rounded-full px-3 py-2 text-sm ring-1 ${slot === s ? "bg-gold text-on-gold ring-gold" : "text-bone ring-white/15 hover:ring-gold/60"}`}
                  title={`${lagosTime(s)} in Lagos`}
                >
                  {localTime(s)}
                </button>
              ))}
            </div>
            {slot ? (
              <>
                {!booking ? (
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder="What would you like to cover? (optional)"
                    className="w-full rounded-2xl bg-ink-950 p-3 text-sm text-bone ring-1 ring-white/10 placeholder:text-smoke focus:outline-none focus:ring-gold/60"
                  />
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    booking
                      ? submit({ action: "reschedule", start: slot }, `/api/student/bookings/${booking.id}`, "PATCH", "moved")
                      : submit({ start: slot, notes }, `/api/student/engagements/${engagementId}/booking`, "POST", "booked")
                  }
                  className="h-11 w-full rounded-full bg-gold text-sm font-medium text-on-gold hover:bg-gold-bright disabled:opacity-60"
                >
                  {busy ? "Saving…" : booking ? `Move to ${localTime(slot)}` : `Book ${localTime(slot)}`}
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <p className="px-2 text-sm text-ash">Pick a gold day to see the free times.</p>
        )}
        {booking ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Cancel this session? You can book a new time afterwards.")) {
                submit({ action: "cancel" }, `/api/student/bookings/${booking.id}`, "PATCH", "cancelled");
              }
            }}
            className="px-2 text-sm text-red-300 hover:text-red-200"
          >
            Cancel this session instead
          </button>
        ) : null}
        {error ? <p className="rounded-2xl bg-red-500/10 p-3 text-sm text-red-300 ring-1 ring-red-400/30">{error}</p> : null}
      </div>
    </div>
  );
}
