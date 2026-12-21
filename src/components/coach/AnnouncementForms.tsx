"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Send, Smartphone, X } from "lucide-react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, Spinner, ghostButton, goldButton, send } from "./form-kit";

/** The coach portal's announcement composer: write, check who it reaches, confirm, send in batches. */

const label = "block space-y-1.5 text-sm text-ash";
const hint = "text-xs text-smoke";

export type Audience = "all" | "paid" | "unpaid" | "users" | "emails";

const AUDIENCES: { value: Audience; label: string; hint: string }[] = [
  { value: "all", label: "Everyone", hint: "Every member with an account (not the team)." },
  { value: "paid", label: "Paying members", hint: "Growth Circle access is active." },
  { value: "unpaid", label: "Non-paying members", hint: "Members without Growth Circle access." },
  { value: "users", label: "Chosen people", hint: "Search and pick people." },
  { value: "emails", label: "Email addresses", hint: "Type or paste addresses. Push reaches those with an account." },
];

const SCREENS = [
  { value: "", label: "Notifications (default)" },
  { value: "/home", label: "Home" },
  { value: "/goals", label: "Goals" },
  { value: "/community", label: "Community" },
  { value: "/library", label: "Library" },
  { value: "/explore", label: "Events and classes" },
  { value: "/store", label: "Store" },
  { value: "/membership", label: "Membership" },
  { value: "/sessions", label: "Mentor calls" },
];

type Person = { id: string; name: string; email: string; role: string };

type Preview = {
  recipients: number;
  accounts: number;
  push: { inbox: number; phones: number; optedOut: number } | null;
  email: { reach: number; optedOut: number } | null;
  invalidEmails: string[];
};

type Progress = { pending: number; sent: number; failed: number; done: boolean };

/** Sends batches until nobody is left, reporting progress as it goes. */
async function sendAll(id: string, onProgress: (p: Progress) => void) {
  for (;;) {
    const progress: Progress = await send(`/api/coach/broadcasts/${id}/send`, "POST");
    onProgress(progress);
    if (progress.done) return progress;
  }
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

export type ComposerPerson = Person;

/**
 * `initialPeople` starts it on "Chosen people" with them picked (for "send to
 * this person" and "send a test to me"); `onSent` runs after a send finishes.
 */
export function AnnouncementComposer({
  initialPeople,
  initialEmail = false,
  initialAudience,
  onSent,
}: { initialPeople?: Person[]; initialEmail?: boolean; initialAudience?: Audience; onSent?: (note: string) => void } = {}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const [push, setPush] = useState(true);
  const [email, setEmail] = useState(initialEmail);
  const [audience, setAudience] = useState<Audience>(initialAudience ?? (initialPeople?.length ? "users" : "all"));
  const [people, setPeople] = useState<Person[]>(initialPeople ?? []);
  const [emails, setEmails] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"preview" | "send" | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<(Progress & { total: number }) | null>(null);
  const [sentNote, setSentNote] = useState("");

  // Any change to the message or audience means the count must be checked again.
  useEffect(() => setPreview(null), [title, message, url, push, email, audience, people, emails]);

  const payload = () => ({ title, message, url, push, email, audience, userIds: people.map((p) => p.id), emails });

  async function checkReach() {
    setBusy("preview");
    setError("");
    setSentNote("");
    try {
      const data = await send("/api/coach/broadcasts/preview", "POST", payload());
      setPreview(data.preview);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  async function sendNow() {
    if (!preview) return;
    setBusy("send");
    setError("");
    try {
      const created = await send("/api/coach/broadcasts", "POST", payload());
      setProgress({ pending: created.recipients, sent: 0, failed: 0, done: false, total: created.recipients });
      const final = await sendAll(created.id, (p) => setProgress({ ...p, total: created.recipients }));
      const note = `Sent to ${plural(final.sent, "person", "people")}${final.failed ? `. ${final.failed} failed; see the history below.` : "."}`;
      setSentNote(note);
      onSent?.(note);
      setTitle("");
      setMessage("");
      setPeople([]);
      setEmails("");
      setPreview(null);
    } catch (caught) {
      setError(
        `${caught instanceof Error ? caught.message : "Something went wrong."} Nothing is sent twice: use Resume in the history below to finish.`
      );
    } finally {
      setBusy(null);
      setProgress(null);
      router.refresh();
    }
  }

  const ready = title.trim() && message.trim() && (push || email);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
        <label className={label}>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={brandInputClass} placeholder="Doors open for the June bootcamp" />
          <span className={hint}>The push title and the email subject.</span>
        </label>
        <label className={label}>
          Opens in the app
          <select value={url} onChange={(e) => setUrl(e.target.value)} className={brandInputClass}>
            {SCREENS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <span className={hint}>Where tapping the push goes.</span>
        </label>
      </div>
      <label className={label}>
        Message
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1500} rows={6} className={`${brandInputClass} h-auto py-3`} />
        <span className={hint}>
          {message.length}/1500. The phone shows the first line or two; the inbox and the email show all of it.
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className="text-sm text-ash">Send by</legend>
        <div className="flex flex-wrap gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-bone">
            <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="accent-gold" />
            <Smartphone className="size-4 text-ash" /> Push and in-app inbox
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-bone">
            <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="accent-gold" />
            <Mail className="size-4 text-ash" /> Email
          </label>
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm text-ash">Send to</legend>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {AUDIENCES.map((a) => (
            <label
              key={a.value}
              className={`cursor-pointer rounded-2xl p-3 ring-1 transition ${audience === a.value ? "bg-gold/10 ring-gold/60" : "ring-white/10 hover:ring-white/25"}`}
            >
              <span className="flex items-center gap-2 text-sm text-bone">
                <input type="radio" name="audience" checked={audience === a.value} onChange={() => setAudience(a.value)} className="accent-gold" />
                {a.label}
              </span>
              <span className={`${hint} mt-1 block`}>{a.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {audience === "users" && <PeoplePicker people={people} onChange={setPeople} />}
      {audience === "emails" && (
        <label className={label}>
          Email addresses
          <textarea value={emails} onChange={(e) => setEmails(e.target.value)} rows={4} className={`${brandInputClass} h-auto py-3`} placeholder="ada@example.com, tolu@example.com" />
          <span className={hint}>Separate with commas, spaces or new lines. Duplicates are sent once.</span>
        </label>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={checkReach} disabled={busy !== null || !ready} className={ghostButton}>
          <Spinner on={busy === "preview"} /> Check who it reaches
        </button>
      </div>

      {preview && (
        <div className="space-y-3 rounded-2xl bg-ink-950 p-5 ring-1 ring-gold/40">
          <p className="text-bone">
            This goes to <strong>{plural(preview.recipients, "person", "people")}</strong>
            {preview.recipients !== preview.accounts ? ` (${preview.accounts.toLocaleString()} with an account)` : ""}.
          </p>
          <ul className="space-y-1 text-sm text-ash">
            {preview.push && (
              <li>
                Push: in the app inbox for {plural(preview.push.inbox, "person", "people")}; on the phone of {plural(preview.push.phones, "person", "people")}
                {preview.push.optedOut ? ` (${preview.push.optedOut} turned push off and get the inbox only)` : ""}.
              </li>
            )}
            {preview.email && (
              <li>
                Email: {plural(preview.email.reach, "address", "addresses")}
                {preview.email.optedOut ? ` (${preview.email.optedOut} unsubscribed and are skipped)` : ""}.
              </li>
            )}
            {preview.invalidEmails.length > 0 && (
              <li className="text-red-400">Fix these first: {preview.invalidEmails.slice(0, 8).join(", ")}</li>
            )}
          </ul>
          {preview.recipients > 0 && !preview.invalidEmails.length && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Send “${title.trim()}” to ${plural(preview.recipients, "person", "people")}? This can't be undone.`)) sendNow();
                }}
                disabled={busy !== null}
                className={goldButton}
              >
                <Spinner on={busy === "send"} />
                {busy !== "send" && <Send className="size-4" />} Send to {plural(preview.recipients, "person", "people")}
              </button>
              <button type="button" onClick={() => setPreview(null)} disabled={busy !== null} className={ghostButton}>
                Edit
              </button>
            </div>
          )}
        </div>
      )}

      {progress && <ProgressBar sent={progress.sent + progress.failed} total={progress.total} />}
      {sentNote && <p className="text-sm text-gold">{sentNote}</p>}
      <ErrorText error={error} />
    </div>
  );
}

function ProgressBar({ sent, total }: { sent: number; total: number }) {
  const pct = total ? Math.round((sent / total) * 100) : 100;
  return (
    <div className="space-y-1.5" aria-live="polite">
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-gold transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className={hint}>
        Sending… {sent.toLocaleString()} of {total.toLocaleString()}. Keep this page open.
      </p>
    </div>
  );
}

function PeoplePicker({ people, onChange }: { people: Person[]; onChange: (next: Person[]) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [searching, setSearching] = useState(false);
  const latest = useRef("");

  useEffect(() => {
    const term = q.trim();
    latest.current = term;
    if (term.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await send(`/api/coach/broadcasts/people?q=${encodeURIComponent(term)}`, "GET");
        if (latest.current === term) setResults(data.people);
      } catch {
        if (latest.current === term) setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const chosen = new Set(people.map((p) => p.id));

  return (
    <div className="space-y-3">
      <label className={label}>
        Find people
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or @username" className={brandInputClass} />
      </label>
      {searching && <p className={hint}>Searching…</p>}
      {results.length > 0 && (
        <ul className="divide-y divide-white/5 rounded-2xl ring-1 ring-white/10">
          {results.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-sm text-bone">{p.name}</span>
                <span className="block truncate text-xs text-smoke">
                  {p.email}
                  {p.role !== "student" ? ` · ${p.role}` : ""}
                </span>
              </span>
              <button
                type="button"
                disabled={chosen.has(p.id)}
                onClick={() => onChange([...people, p])}
                className="shrink-0 rounded-full px-3 py-1 text-xs text-gold ring-1 ring-gold/40 disabled:opacity-40"
              >
                {chosen.has(p.id) ? "Added" : "Add"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {people.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {people.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1.5 rounded-full bg-white/5 py-1 pl-3 pr-1.5 text-sm text-bone ring-1 ring-white/10">
              {p.name}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onChange(people.filter((x) => x.id !== p.id))} className="rounded-full p-0.5 text-ash hover:text-bone">
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Finishes an announcement whose sending was interrupted. */
export function ResumeBroadcast({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await sendAll(id, () => router.refresh());
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Something went wrong.");
          } finally {
            setBusy(false);
            router.refresh();
          }
        }}
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-gold ring-1 ring-gold/40 disabled:opacity-50"
      >
        <Spinner on={busy} /> Resume sending
      </button>
      <ErrorText error={error} />
    </span>
  );
}
