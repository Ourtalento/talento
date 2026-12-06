"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CalendarClock, Check, Loader2, PlayCircle, Users, Video } from "lucide-react";
import type { CircleEventView } from "../../lib/circle-feed";
import { brandInputClass } from "../brand/primitives";

const KIND_LABELS: Record<string, string> = {
  group_coaching: "Group coaching",
  training: "Training",
  hot_seat: "Hot seat",
  networking: "Networking",
};

async function api(url: string, method: string, body: unknown) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message ?? "Something went wrong. Try again.");
  return result.data;
}

function when(value: string | Date) {
  return new Date(value).toLocaleString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

export function SessionCard({ event, moderator }: { event: CircleEventView; moderator: boolean }) {
  const router = useRouter();
  const [going, setGoing] = useState(event.going);
  const [count, setCount] = useState(event.rsvpCount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function rsvp() {
    setBusy(true);
    setError("");
    try {
      const data = await api(`/api/circle/events/${event.id}/rsvp`, "POST", { going: !going });
      setGoing(data.going);
      setCount(data.rsvpCount);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save that.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!window.confirm("Cancel this session for everyone?")) return;
    try {
      await api(`/api/circle/events/${event.id}`, "PATCH", { cancelled: true });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't cancel.");
    }
  }

  return (
    <article className={`rounded-[1.75rem] p-6 ring-1 ${event.cancelled ? "bg-ink-950 ring-white/5" : "bg-ink-900 ring-white/10"}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-gold/10 px-3 py-1 text-gold ring-1 ring-gold/25">{KIND_LABELS[event.kind] ?? "Session"}</span>
        <span className="text-smoke">{event.durationMinutes} min · Hosted by {event.host.name}</span>
        {event.cancelled ? <span className="text-red-300">Cancelled</span> : null}
      </div>
      <h3 className={`mt-4 text-2xl font-semibold ${event.cancelled ? "text-ash line-through" : "text-bone"}`}>{event.title}</h3>
      <p className="mt-2 flex items-center gap-2 text-ash" suppressHydrationWarning>
        <CalendarClock className="size-4 text-gold" /> {when(event.startsAt)}
      </p>
      {event.description ? <p className="mt-4 whitespace-pre-line text-bone/85">{event.description}</p> : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {event.isPast ? (
          event.recordingUrl ? (
            <a
              href={event.recordingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold hover:bg-gold-bright"
            >
              <PlayCircle className="size-4" /> Watch the recording
            </a>
          ) : (
            <span className="text-sm text-smoke">Recording coming soon.</span>
          )
        ) : event.cancelled ? null : (
          <>
            {event.joinOpen && event.joinUrl ? (
              <a
                href={event.joinUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold hover:bg-gold-bright"
              >
                <Video className="size-4" /> Join now
              </a>
            ) : null}
            <button
              type="button"
              onClick={rsvp}
              disabled={busy}
              aria-pressed={going}
              className={`inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm ring-1 transition ${
                going ? "bg-gold/15 text-gold ring-gold/50" : "text-bone ring-white/15 hover:ring-gold/60"
              }`}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : going ? <Check className="size-4" /> : null}
              {going ? "You're going" : "I'll be there"}
            </button>
            <span className="inline-flex items-center gap-1.5 text-sm text-ash">
              <Users className="size-4" /> {count} going
            </span>
            {!event.joinOpen ? <span className="text-xs text-smoke">The join link opens 30 minutes before.</span> : null}
            {moderator ? (
              <button type="button" onClick={cancel} className="ml-auto text-sm text-ash hover:text-red-300">
                Cancel session
              </button>
            ) : null}
          </>
        )}
      </div>
      {moderator && event.isPast ? <RecordingForm eventId={event.id} current={event.recordingUrl} /> : null}
      {error ? <p role="alert" className="mt-3 text-sm text-red-400">{error}</p> : null}
    </article>
  );
}

function RecordingForm({ eventId, current }: { eventId: string; current: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await api(`/api/circle/events/${eventId}`, "PATCH", { recordingUrl: url });
          router.refresh();
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Couldn't save.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <input value={url} onChange={(event) => setUrl(event.target.value)} type="url" placeholder="Recording link" aria-label="Recording link" className={brandInputClass} />
      <button type="submit" disabled={busy} className="rounded-full px-4 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60">
        Save
      </button>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
    </form>
  );
}

export function SessionComposer() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError("");
    try {
      // datetime-local has no timezone: sessions are scheduled in Lagos time (UTC+1).
      const startsAt = data.startsAt ? new Date(`${data.startsAt}:00+01:00`).toISOString() : "";
      await api("/api/circle/events", "POST", { ...data, startsAt, durationMinutes: Number(data.durationMinutes) });
      setFormKey((key) => key + 1);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't schedule that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-2 block text-sm text-ash">Title</span>
          <input name="title" required className={brandInputClass} placeholder="Monthly group coaching: content that converts" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Type</span>
          <select name="kind" defaultValue="group_coaching" className={brandInputClass}>
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Starts (Lagos time)</span>
          <input name="startsAt" type="datetime-local" required className={brandInputClass} />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Length (minutes)</span>
          <input name="durationMinutes" type="number" min={15} max={480} defaultValue={60} required className={brandInputClass} />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Join link (Zoom, Meet…)</span>
          <input name="joinUrl" type="url" className={brandInputClass} placeholder="https://" />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-2 block text-sm text-ash">What we&apos;ll cover</span>
          <textarea name="description" rows={3} className={brandInputClass} />
        </label>
      </div>
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold hover:bg-gold-bright disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : null} Schedule session
      </button>
    </form>
  );
}

export function GiftMembershipForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);

  return (
    <form
      key={formKey}
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        setBusy(true);
        setError("");
        setMessage("");
        try {
          const result = await api("/api/coach/circle/members", "POST", { ...data, months: Number(data.months) });
          setMessage(
            `Done. ${result.email} has access until ${new Date(result.accessEndsAt).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}.`
          );
          setFormKey((key) => key + 1);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Couldn't gift that.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block">
        <span className="mb-2 block text-sm text-ash">Member email</span>
        <input name="email" type="email" required className={brandInputClass} placeholder="member@example.com" />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm text-ash">Months</span>
        <select name="months" defaultValue="1" className={brandInputClass}>
          {[1, 2, 3, 6, 12].map((months) => (
            <option key={months} value={months}>
              {months} month{months > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60 disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : null} Gift membership
      </button>
      {message ? <p className="text-sm text-emerald-300">{message}</p> : null}
      {error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null}
    </form>
  );
}
