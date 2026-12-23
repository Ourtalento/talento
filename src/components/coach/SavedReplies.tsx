"use client";

import { useEffect, useState } from "react";

type Reply = { id: string; title: string; body: string };

const input = "w-full rounded-xl bg-ink-950 px-3 py-2 text-sm text-bone ring-1 ring-white/10 placeholder:text-smoke focus:outline-none focus:ring-gold/60";

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? "Couldn’t save.");
  return json.data;
}

/**
 * Saved answers above the reply box: tap one to drop it into the reply, then
 * edit before sending. "Edit saved replies" adds, changes or removes them.
 */
export function SavedReplies({ onUse }: { onUse: (body: string) => void }) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [managing, setManaging] = useState(false);
  const [editing, setEditing] = useState<Reply | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/coach/support/replies", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => live && setReplies(json.data?.replies ?? []))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const save = async (form: HTMLFormElement) => {
    const data = Object.fromEntries(new FormData(form)) as { title: string; body: string };
    setError("");
    try {
      if (editing?.id) {
        const { reply } = await call(`/api/coach/support/replies/${editing.id}`, "PATCH", data);
        setReplies((list) => list.map((r) => (r.id === reply.id ? reply : r)));
      } else {
        const { reply } = await call("/api/coach/support/replies", "POST", data);
        setReplies((list) => [...list, reply]);
      }
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t save.");
    }
  };

  const remove = async (reply: Reply) => {
    if (!confirm(`Delete the saved reply “${reply.title}”?`)) return;
    try {
      await call(`/api/coach/support/replies/${reply.id}`, "DELETE");
      setReplies((list) => list.filter((r) => r.id !== reply.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t delete.");
    }
  };

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {replies.map((r) => (
          <button
            key={r.id}
            type="button"
            title={r.body}
            onClick={() => onUse(r.body)}
            className="rounded-full px-3 py-1 text-xs text-bone ring-1 ring-white/15 hover:ring-gold/60"
          >
            {r.title}
          </button>
        ))}
        <button type="button" onClick={() => setManaging((v) => !v)} className="px-2 py-1 text-xs text-gold hover:underline">
          {managing ? "Done" : "Edit saved replies"}
        </button>
      </div>

      {managing ? (
        <div className="space-y-2 rounded-2xl bg-ink-950 p-3 ring-1 ring-white/10">
          {error ? <p className="text-sm text-red-400">{error}</p> : null}
          {editing ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void save(e.currentTarget);
              }}
            >
              <input name="title" required maxLength={40} defaultValue={editing.title} placeholder="Short name, e.g. Reset password" className={input} />
              <textarea name="body" required maxLength={1000} rows={4} defaultValue={editing.body} placeholder="The reply members will get" className={input} />
              <div className="flex gap-2">
                <button type="submit" className="rounded-full bg-gold px-4 py-1.5 text-sm font-medium text-on-gold">
                  Save
                </button>
                <button type="button" onClick={() => setEditing(null)} className="rounded-full px-4 py-1.5 text-sm text-bone ring-1 ring-white/15">
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <ul className="space-y-1">
                {replies.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/5">
                    <span className="min-w-0 flex-1 truncate text-sm text-bone">{r.title}</span>
                    <button type="button" onClick={() => setEditing(r)} className="text-xs text-gold hover:underline">
                      Edit
                    </button>
                    <button type="button" onClick={() => void remove(r)} className="text-xs text-red-400 hover:underline">
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setEditing({ id: "", title: "", body: "" })} className="text-sm text-gold hover:underline">
                + Add a saved reply
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
