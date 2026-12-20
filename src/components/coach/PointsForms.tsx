"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, Spinner, goldButton, send, useAction } from "./form-kit";

const label = "block space-y-1.5 text-sm text-ash";
const hint = "text-xs text-smoke";

type Person = { id: string; name: string; email: string; role: string; balance: number };

/** Search for a member; choosing one opens their points below. */
export function PointsMemberSearch() {
  const router = useRouter();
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
        const data = await send(`/api/coach/points/people?q=${encodeURIComponent(term)}`, "GET");
        if (latest.current === term) setResults(data.people);
      } catch {
        if (latest.current === term) setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <div className="space-y-3">
      <label className={label}>
        Find a member
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email or @username" className={brandInputClass} />
      </label>
      {searching && <p className={hint}>Searching…</p>}
      {results.length > 0 && (
        <ul className="divide-y divide-white/5 rounded-2xl ring-1 ring-white/10">
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  router.push(`/coach/points?member=${p.id}`);
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-white/5"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm text-bone">{p.name}</span>
                  <span className="block truncate text-xs text-smoke">{p.email}</span>
                </span>
                <span className="shrink-0 text-sm text-gold">{p.balance.toLocaleString()} pts</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!searching && q.trim().length >= 2 && results.length === 0 && <p className={hint}>No one matches that.</p>}
    </div>
  );
}

/** Add or take away points by hand. A reason is required and shows in the member's history. */
export function PointsAdjustForm({ userId, name }: { userId: string; name: string }) {
  const { busy, error, run } = useAction();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const value = Number(amount);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(value) || value === 0) return;
    const verb = value > 0 ? `Give ${name} ${value.toLocaleString()} points` : `Take ${Math.abs(value).toLocaleString()} points from ${name}`;
    if (!window.confirm(`${verb}?`)) return;
    const done = await run("adjust", () => send(`/api/coach/points/${userId}/adjust`, "POST", { amount: value, note }));
    if (done) {
      setAmount("");
      setNote("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className={label}>
          Points
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder="e.g. 50 or -50" className={brandInputClass} />
        </label>
        <label className={label}>
          Reason
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Shown in their history" className={brandInputClass} />
        </label>
      </div>
      <p className={hint}>Use a minus sign to take points away. The balance can’t go below zero.</p>
      <ErrorText error={error} />
      <button type="submit" disabled={busy !== null || !Number.isInteger(value) || value === 0 || !note.trim()} className={goldButton}>
        <Spinner on={busy === "adjust"} />
        Save change
      </button>
    </form>
  );
}
