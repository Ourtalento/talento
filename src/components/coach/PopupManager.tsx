"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { AdminPopup } from "../../lib/popups";
import { Accent, brandInputClass } from "../brand/primitives";
import { DashboardHeading } from "../portal/DashboardHeading";
import { ImageUploadField } from "./ImageUploadField";

const AUDIENCE = { all: "Everyone", paid: "Paying members", unpaid: "Non-paying members" } as const;
const REPEAT: [string, string][] = [
  ["0", "Once"],
  ["1", "Every day"],
  ["3", "Every 3 days"],
  ["7", "Every week"],
  ["14", "Every 2 weeks"],
  ["30", "Every month"],
];
const label = "block space-y-1.5 text-sm text-ash";
const goldButton = "inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-medium text-on-gold disabled:opacity-50";
const ghostButton = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60";

const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "");

/** Pop-ups the app shows once to each member when they open it. */
export function PopupManager({ initial }: { initial: AdminPopup[] }) {
  const [popups, setPopups] = useState(initial);
  const [editing, setEditing] = useState<AdminPopup | "new" | null>(null);

  const call = async (url: string, method: string, body?: unknown) => {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message ?? "Something went wrong.");
    return json.data;
  };

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Manage"
        title={
          <>
            App <Accent>pop-ups</Accent>
          </>
        }
        description="A pop-up shows once to each member the next time they open the app. They can close it; the button is optional."
      />

      {editing ? (
        <PopupForm
          popup={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSave={async (values) => {
            const saved =
              editing === "new" ? await call("/api/coach/popups", "POST", values) : await call(`/api/coach/popups/${editing.id}`, "PATCH", values);
            setPopups((all) => (editing === "new" ? [saved.popup, ...all] : all.map((p) => (p.id === saved.popup.id ? saved.popup : p))));
            setEditing(null);
          }}
        />
      ) : (
        <button type="button" className={goldButton} onClick={() => setEditing("new")}>
          <Plus className="size-4" /> New pop-up
        </button>
      )}

      <ul className="space-y-3">
        {popups.length === 0 ? <li className="text-sm text-ash">No pop-ups yet.</li> : null}
        {popups.map((p) => (
          <li key={p.id} className="flex flex-wrap items-start gap-4 rounded-2xl bg-ink-900 p-4 ring-1 ring-white/10">
            {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-16 w-24 rounded-lg object-cover" /> : null}
            <div className="min-w-0 flex-1">
              <p className="text-bone">{p.title}</p>
              <p className="line-clamp-2 text-sm text-ash">{p.body}</p>
              <p className="mt-1 text-xs text-smoke">
                {AUDIENCE[p.audience]} · {p.repeatDays ? `Every ${p.repeatDays} day${p.repeatDays === 1 ? "" : "s"}` : "Once"} · Seen by {p.seenCount} · Button taps {p.clickCount}
                {p.ctaLabel ? ` · Button: “${p.ctaLabel}” → ${p.ctaUrl}` : " · No button"}
                {p.endsAt ? ` · Ends ${new Date(p.endsAt).toLocaleDateString("en-NG")}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-ash">
                <input
                  type="checkbox"
                  checked={p.active}
                  onChange={async (e) => {
                    const saved = await call(`/api/coach/popups/${p.id}`, "PATCH", { active: e.target.checked }).catch((err) => alert(err.message));
                    if (saved) setPopups((all) => all.map((x) => (x.id === p.id ? saved.popup : x)));
                  }}
                />
                Live
              </label>
              <button type="button" aria-label="Edit pop-up" className="grid size-9 place-items-center rounded-full text-ash hover:text-bone" onClick={() => setEditing(p)}>
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Delete pop-up"
                className="grid size-9 place-items-center rounded-full text-ash hover:text-red-400"
                onClick={async () => {
                  if (!confirm(`Delete “${p.title}”? This can’t be undone.`)) return;
                  await call(`/api/coach/popups/${p.id}`, "DELETE").catch((err) => alert(err.message));
                  setPopups((all) => all.filter((x) => x.id !== p.id));
                }}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PopupForm({
  popup,
  onSave,
  onCancel,
}: {
  popup: AdminPopup | null;
  onSave: (values: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  const [withButton, setWithButton] = useState(Boolean(popup?.ctaLabel));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="space-y-4 rounded-2xl bg-ink-900 p-5 ring-1 ring-white/10"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
        setBusy(true);
        setError("");
        try {
          await onSave({
            title: data.title,
            body: data.body,
            imageUrl: data.imageUrl,
            audience: data.audience,
            repeatDays: Number(data.repeatDays || 0),
            ctaLabel: withButton ? data.ctaLabel : "",
            ctaUrl: withButton ? data.ctaUrl : "",
            startsAt: data.startsAt ? new Date(data.startsAt).toISOString() : null,
            endsAt: data.endsAt ? new Date(data.endsAt).toISOString() : null,
            active: popup?.active ?? true,
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : "Couldn’t save.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className={label}>
        Title
        <input name="title" required maxLength={80} defaultValue={popup?.title} className={brandInputClass} placeholder="Brand Build starts Monday" />
      </label>
      <label className={label}>
        Message
        <textarea name="body" rows={4} maxLength={600} defaultValue={popup?.body} className={brandInputClass} />
      </label>
      <ImageUploadField name="imageUrl" label="Picture (optional)" sizeHint="1200 × 675 px (16:9)" defaultValue={popup?.imageUrl} folder="announcements" aspect="aspect-video" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className={label}>
          How often
          <select name="repeatDays" defaultValue={String(popup?.repeatDays ?? 0)} className={brandInputClass}>
            {REPEAT.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Who sees it
          <select name="audience" defaultValue={popup?.audience ?? "all"} className={brandInputClass}>
            {Object.entries(AUDIENCE).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Show from (optional)
          <input type="datetime-local" name="startsAt" defaultValue={toLocal(popup?.startsAt ?? null)} className={brandInputClass} />
        </label>
        <label className={label}>
          Stop showing (optional)
          <input type="datetime-local" name="endsAt" defaultValue={toLocal(popup?.endsAt ?? null)} className={brandInputClass} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-ash">
        <input type="checkbox" checked={withButton} onChange={(e) => setWithButton(e.target.checked)} /> Add a button
      </label>
      {withButton ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Button text
            <input name="ctaLabel" maxLength={30} defaultValue={popup?.ctaLabel} className={brandInputClass} placeholder="Join now" />
          </label>
          <label className={label}>
            Where it goes
            <input name="ctaUrl" defaultValue={popup?.ctaUrl} className={brandInputClass} placeholder="/membership, /store, /library or https://…" />
          </label>
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <div className="flex gap-3">
        <button type="submit" className={goldButton} disabled={busy}>
          {busy ? "Saving…" : popup ? "Save changes" : "Create pop-up"}
        </button>
        <button type="button" className={ghostButton} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
