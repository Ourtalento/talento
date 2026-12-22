"use client";

import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, ghostButton, goldButton, send, Spinner, useAction } from "./form-kit";
import type { BrandDoctorQuestion } from "../../lib/brand-doctor";

const TYPES = [
  { value: "single", label: "Pick one" },
  { value: "multi", label: "Pick any" },
  { value: "scale", label: "1 to 5" },
  { value: "text", label: "Written answer" },
] as const;

type Draft = Omit<BrandDoctorQuestion, "options"> & { options: string };

/** The question list: add, reorder, edit and remove, then save once. */
export function BrandDoctorEditor({ intro, questions }: { intro: string; questions: BrandDoctorQuestion[] }) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState(intro);
  const [list, setList] = useState<Draft[]>(questions.map((q) => ({ ...q, options: q.options.join("\n") })));
  const update = (i: number, patch: Partial<Draft>) => setList((l) => l.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const move = (i: number, by: number) =>
    setList((l) => {
      const next = [...l];
      const [q] = next.splice(i, 1);
      next.splice(i + by, 0, q);
      return next;
    });

  return (
    <div className="space-y-6">
      <label className="block space-y-1.5 text-sm text-bone">
        Intro shown before the first question
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={300} rows={2} className={brandInputClass} />
      </label>
      <ol className="space-y-4">
        {list.map((q, i) => (
          <li key={i} className="space-y-3 rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-widest text-gold">Question {i + 1}</span>
              <span className="flex-1" />
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-full p-2 text-ash ring-1 ring-white/10 disabled:opacity-30">
                <ArrowUp className="size-4" />
              </button>
              <button type="button" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="rounded-full p-2 text-ash ring-1 ring-white/10 disabled:opacity-30">
                <ArrowDown className="size-4" />
              </button>
              <button type="button" aria-label="Remove question" onClick={() => setList((l) => l.filter((_, j) => j !== i))} className="rounded-full p-2 text-ash ring-1 ring-white/10 hover:text-red-400">
                <Trash2 className="size-4" />
              </button>
            </div>
            <input value={q.prompt} onChange={(e) => update(i, { prompt: e.target.value })} maxLength={200} placeholder="The question" className={brandInputClass} />
            <input value={q.help} onChange={(e) => update(i, { help: e.target.value })} maxLength={200} placeholder="A short hint (optional)" className={brandInputClass} />
            <div className="flex flex-wrap items-center gap-2">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => update(i, { type: t.value })}
                  className={`rounded-full px-3 py-1.5 text-sm ring-1 ${q.type === t.value ? "bg-gold/15 text-bone ring-gold/60" : "text-ash ring-white/15"}`}
                >
                  {t.label}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-2 text-sm text-ash">
                <input type="checkbox" checked={q.required} onChange={(e) => update(i, { required: e.target.checked })} /> Must answer
              </label>
            </div>
            {q.type === "single" || q.type === "multi" ? (
              <textarea value={q.options} onChange={(e) => update(i, { options: e.target.value })} rows={4} placeholder="Choices, one per line" className={brandInputClass} />
            ) : null}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={ghostButton}
          onClick={() => setList((l) => [...l, { id: "", prompt: "", help: "", type: "single", options: "", required: true }])}
        >
          <Plus className="size-4" /> Add a question
        </button>
        <button
          type="button"
          className={goldButton}
          disabled={!!busy}
          onClick={() => run("save", () => send("/api/coach/brand-doctor", "PUT", { intro: text, questions: list.map((q) => ({ ...q, options: q.options.split("\n") })) }))}
        >
          <Spinner on={busy === "save"} /> Save questions
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}

export function MarkSeenForm({ id, note }: { id: string; note: string }) {
  const { busy, error, run } = useAction();
  const [value, setValue] = useState(note);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Note for the team (optional)" className={`${brandInputClass} flex-1`} />
        <button type="button" className={ghostButton} disabled={!!busy} onClick={() => run("seen", () => send(`/api/coach/brand-doctor/${id}`, "POST", { note: value }))}>
          <Spinner on={!!busy} /> <Check className="size-4" /> Mark seen
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}
