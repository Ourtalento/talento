"use client";

import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ToggleButton, ToggleButtonGroup, useMediaQuery } from "@mui/material";
import { CalendarDays, ChevronLeft, ChevronRight, ExternalLink, List, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminHeader, StatGrid } from "./AdminHeader";
import { ConfirmDialog, StatusChip, useAdminApi } from "./AdminKit";
import type { BookingKind, CalendarBooking } from "../../lib/admin-bookings";

const KINDS: Record<BookingKind, { label: string; dot: string; chip: string }> = {
  mentor: { label: "Mentor calls", dot: "bg-amber-400", chip: "bg-amber-400/15 text-amber-200 ring-amber-400/30" },
  coaching: { label: "Coaching", dot: "bg-sky-400", chip: "bg-sky-400/15 text-sky-200 ring-sky-400/30" },
  live: { label: "Live sessions", dot: "bg-emerald-400", chip: "bg-emerald-400/15 text-emerald-200 ring-emerald-400/30" },
  event: { label: "Events", dot: "bg-fuchsia-400", chip: "bg-fuchsia-400/15 text-fuchsia-200 ring-fuchsia-400/30" },
};

const LAGOS = "Africa/Lagos";
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: LAGOS });
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: LAGOS });
/** The Lagos calendar day of a moment, as "2026-12-21". */
const dayKey = (iso: string) => new Date(new Date(iso).getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);

/**
 * Every booking in one month: mentor calls, coaching calls, live sessions and
 * events, in a calendar or as a list.
 */
export function BookingsCalendar({
  bookings,
  month,
  days,
  today,
  prevMonth,
  nextMonth,
  monthLabel,
}: {
  bookings: CalendarBooking[];
  /** "2026-12" */
  month: string;
  /** Every day on the grid, Monday first, as "2026-11-30". */
  days: string[];
  today: string;
  prevMonth: string;
  nextMonth: string;
  monthLabel: string;
}) {
  const call = useAdminApi();
  const phone = useMediaQuery("(max-width:767px)");
  const [view, setView] = useState<"calendar" | "list" | null>(null);
  const [hidden, setHidden] = useState<Set<BookingKind>>(new Set());
  const [open, setOpen] = useState<CalendarBooking | null>(null);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<CalendarBooking | null>(null);
  const shownView = view ?? (phone ? "list" : "calendar");

  const shown = bookings.filter((b) => !hidden.has(b.kind));
  const byDay = new Map<string, CalendarBooking[]>();
  for (const booking of shown) {
    const key = dayKey(booking.startsAt);
    byDay.set(key, [...(byDay.get(key) ?? []), booking]);
  }
  const inMonth = shown.filter((b) => dayKey(b.startsAt).startsWith(month));

  const statusChip = (b: CalendarBooking) =>
    b.status === "cancelled" ? <StatusChip label="Cancelled" tone="red" /> : b.status === "done" ? <StatusChip label="Done" /> : <StatusChip label="Booked" tone="green" />;

  const chip = (b: CalendarBooking) => (
    <button
      key={b.id}
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        setOpen(b);
      }}
      className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] ring-1 ${KINDS[b.kind].chip} ${b.status === "cancelled" ? "line-through opacity-60" : ""}`}
      title={`${time(b.startsAt)} ${b.title} · ${b.people}`}
    >
      {time(b.startsAt)} {b.title}
    </button>
  );

  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "App", href: "/coach/bookings" }}
        title="Bookings"
        description="Every mentor call, coaching call, live session and event, in Lagos time. Click one for details; upcoming mentor calls can be cancelled and the member gets their credits back."
        actions={
          <ToggleButtonGroup size="small" exclusive value={shownView} onChange={(_e, v) => v && setView(v)} aria-label="View">
            <ToggleButton value="calendar" sx={{ px: 1.5, gap: 0.75, textTransform: "none" }}>
              <CalendarDays size={16} /> Calendar
            </ToggleButton>
            <ToggleButton value="list" sx={{ px: 1.5, gap: 0.75, textTransform: "none" }}>
              <List size={16} /> List
            </ToggleButton>
          </ToggleButtonGroup>
        }
      />

      <StatGrid
        stats={[
          { label: "Mentor calls", value: inMonth.filter((b) => b.kind === "mentor" && b.status !== "cancelled").length, hint: `${inMonth.filter((b) => b.kind === "mentor" && b.status === "cancelled").length} cancelled` },
          { label: "Coaching calls", value: inMonth.filter((b) => b.kind === "coaching" && b.status !== "cancelled").length },
          { label: "Live sessions", value: inMonth.filter((b) => b.kind === "live" && b.status !== "cancelled").length },
          { label: "Events", value: inMonth.filter((b) => b.kind === "event" && b.status !== "cancelled").length },
          { label: "Still to come", value: inMonth.filter((b) => b.status === "booked").length, tone: "good" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`?month=${prevMonth}`} aria-label="Previous month" className="grid size-9 place-items-center rounded-full ring-1 ring-white/15 hover:ring-gold/60" scroll={false}>
            <ChevronLeft size={18} />
          </Link>
          <h2 className="min-w-40 text-center text-lg font-medium text-bone">{monthLabel}</h2>
          <Link href={`?month=${nextMonth}`} aria-label="Next month" className="grid size-9 place-items-center rounded-full ring-1 ring-white/15 hover:ring-gold/60" scroll={false}>
            <ChevronRight size={18} />
          </Link>
          <Link href="/coach/bookings" className="ml-1 rounded-full px-3 py-1.5 text-sm text-ash ring-1 ring-white/15 hover:text-bone" scroll={false}>
            Today
          </Link>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {(Object.keys(KINDS) as BookingKind[]).map((kind) => {
            const on = !hidden.has(kind);
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  const next = new Set(hidden);
                  if (on) next.add(kind);
                  else next.delete(kind);
                  setHidden(next);
                }}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs ring-1 transition ${on ? "text-bone ring-white/20" : "text-smoke ring-white/10 opacity-60"}`}
              >
                <span className={`size-2 rounded-full ${KINDS[kind].dot}`} />
                {KINDS[kind].label}
              </button>
            );
          })}
        </div>
      </div>

      {shownView === "calendar" ? (
        <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
          <div className="grid grid-cols-7 border-b border-white/10 bg-ink-900 text-center text-xs text-ash">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const items = byDay.get(day) ?? [];
              const outside = !day.startsWith(month);
              return (
                <div
                  key={day}
                  role="button"
                  tabIndex={0}
                  onClick={() => items.length && setOpenDay(day)}
                  onKeyDown={(event) => event.key === "Enter" && items.length && setOpenDay(day)}
                  className={`min-h-28 space-y-1 border-b border-r border-white/5 p-1.5 ${outside ? "bg-black/30" : "bg-ink-950"} ${items.length ? "cursor-pointer hover:bg-white/[0.03]" : ""}`}
                  aria-label={`${day}: ${items.length} bookings`}
                >
                  <div className="flex justify-end">
                    <span
                      className={`grid size-6 place-items-center rounded-full text-xs ${day === today ? "bg-gold font-semibold text-on-gold" : outside ? "text-smoke" : "text-ash"}`}
                    >
                      {Number(day.slice(8))}
                    </span>
                  </div>
                  {items.slice(0, 3).map(chip)}
                  {items.length > 3 ? <p className="px-1 text-[11px] text-ash">+{items.length - 3} more</p> : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {[...byDay.entries()]
            .filter(([day]) => day.startsWith(month))
            .map(([day, items]) => (
              <section key={day} className="space-y-2">
                <h3 className={`text-sm ${day === today ? "text-gold" : "text-ash"}`}>{longDate(items[0].startsAt)}</h3>
                <ul className="divide-y divide-white/5 overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10">
                  {items.map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => setOpen(b)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03]">
                        <span className={`size-2 shrink-0 rounded-full ${KINDS[b.kind].dot}`} />
                        <span className="w-12 shrink-0 text-sm tabular-nums text-ash">{time(b.startsAt)}</span>
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-sm text-bone ${b.status === "cancelled" ? "line-through opacity-60" : ""}`}>{b.title}</span>
                          <span className="block truncate text-xs text-ash">{b.people}</span>
                        </span>
                        {statusChip(b)}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          {!inMonth.length ? <p className="rounded-2xl bg-ink-900 px-4 py-10 text-center text-sm text-ash ring-1 ring-white/10">Nothing booked in {monthLabel}.</p> : null}
        </div>
      )}

      <Dialog open={Boolean(openDay)} onClose={() => setOpenDay(null)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {openDay ? longDate(`${openDay}T12:00:00Z`) : ""}
          <IconButton aria-label="Close" size="small" onClick={() => setOpenDay(null)}>
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          {(openDay ? (byDay.get(openDay) ?? []) : []).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setOpenDay(null);
                setOpen(b);
              }}
              className="flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5"
            >
              <span className={`size-2 shrink-0 rounded-full ${KINDS[b.kind].dot}`} />
              <span className="w-12 shrink-0 text-sm tabular-nums text-ash">{time(b.startsAt)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-bone">{b.title}</span>
                <span className="block truncate text-xs text-ash">{b.people}</span>
              </span>
            </button>
          ))}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        {open ? (
          <>
            <DialogTitle sx={{ pr: 6 }}>
              <span className="flex items-center gap-2 text-xs font-normal text-ash">
                <span className={`size-2 rounded-full ${KINDS[open.kind].dot}`} /> {KINDS[open.kind].label}
              </span>
              {open.title}
              <IconButton aria-label="Close" size="small" onClick={() => setOpen(null)} sx={{ position: "absolute", right: 12, top: 12 }}>
                <X size={18} />
              </IconButton>
            </DialogTitle>
            <DialogContent dividers>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-ash">When</dt>
                  <dd className="text-bone">
                    {longDate(open.startsAt)}, {time(open.startsAt)} to {time(open.endsAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ash">{open.kind === "event" ? "Where" : "Who"}</dt>
                  <dd className="text-bone">{open.people}</dd>
                </div>
                {open.detail ? (
                  <div>
                    <dt className="text-xs text-ash">Details</dt>
                    <dd className="text-bone">{open.detail}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs text-ash">Status</dt>
                  <dd className="mt-1">{statusChip(open)}</dd>
                </div>
              </dl>
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: "wrap" }}>
              {open.cancellable ? (
                <Button
                  color="error"
                  onClick={() => {
                    setCancelling(open);
                    setOpen(null);
                  }}
                >
                  Cancel this call
                </Button>
              ) : null}
              {open.meetingUrl ? (
                <Button href={open.meetingUrl} target="_blank" rel="noreferrer" variant="outlined" color="inherit" endIcon={<ExternalLink size={14} />}>
                  Meeting link
                </Button>
              ) : null}
              <Button variant="contained" onClick={() => setOpen(null)}>
                Done
              </Button>
            </DialogActions>
          </>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this mentor call?"
        body={`${cancelling?.people ?? ""}. It’s cancelled in Cal.com too, the member gets their call credits back and a push to say so.`}
        confirmLabel="Cancel the call"
        reasonLabel="Reason for the member (optional)"
        onClose={() => setCancelling(null)}
        onConfirm={async ({ reason }) => {
          await call(`/api/coach/mentor-bookings/${cancelling!.id}/cancel`, "POST", { reason }, "Call cancelled. Credits returned.");
        }}
      />
    </div>
  );
}
