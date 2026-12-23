"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SavedReplies } from "./SavedReplies";

type Row = {
  id: string;
  member: { id: string; name: string; email: string; imageUrl: string };
  lastMessage: { preview: string; at: string | null; fromMember: boolean } | null;
  awaiting: boolean;
  unread: number;
};
type Message = { id: string; text: string; author: { id: string; name: string }; createdAt: string; deleted: boolean; photo: { url: string } | null };

const POLL_MS = 4000;

const when = (at: string | null) =>
  at ? new Date(at).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }) : "";

/** The support inbox: chats on the left, the open chat on the right. Refreshes every few seconds. */
export function SupportInbox({ initialChat }: { initialChat: string | null }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [waiting, setWaiting] = useState(0);
  const [onlyWaiting, setOnlyWaiting] = useState(false);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(initialChat);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    const params = new URLSearchParams({ ...(onlyWaiting ? { waiting: "1" } : {}), ...(q ? { q } : {}) });
    const res = await fetch(`/api/coach/support?${params}`, { cache: "no-store" });
    if (!res.ok) return;
    const { data } = await res.json();
    setRows(data.chats);
    setWaiting(data.waiting);
  }, [onlyWaiting, q]);

  const loadChat = useCallback(async (id: string) => {
    const res = await fetch(`/api/coach/support/${id}/messages`, { cache: "no-store" });
    if (!res.ok) return;
    const { data } = await res.json();
    setMessages((prev) => (prev.length === data.messages.length && prev.at(-1)?.id === data.messages.at(-1)?.id ? prev : data.messages));
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void loadList(), 0);
    const t = setInterval(() => void loadList(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [loadList]);

  useEffect(() => {
    if (!openId) return;
    const first = setTimeout(() => void loadChat(openId), 0);
    const t = setInterval(() => void loadChat(openId), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [openId, loadChat]);

  const pick = (id: string) => {
    if (id === openId) return;
    setMessages([]);
    setOpenId(id);
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const open = rows.find((r) => r.id === openId) ?? null;

  const send = async () => {
    const body = text.trim();
    if (!body || !openId) return;
    setSending(true);
    setError("");
    const res = await fetch(`/api/coach/support/${openId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: body }),
    });
    setSending(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).message ?? "Couldn’t send. Try again.");
      return;
    }
    setText("");
    void loadChat(openId);
    void loadList();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <section className="rounded-2xl bg-ink-900 p-4 ring-1 ring-white/10">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg text-bone">Chats</h2>
          <span className="rounded-full bg-gold/15 px-3 py-1 text-xs text-gold">{waiting} waiting</span>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or email"
          className="mt-3 w-full rounded-xl bg-ink-950 px-3 py-2 text-sm text-bone ring-1 ring-white/10 placeholder:text-smoke focus:outline-none focus:ring-gold/60"
        />
        <label className="mt-3 flex items-center gap-2 text-sm text-ash">
          <input type="checkbox" checked={onlyWaiting} onChange={(e) => setOnlyWaiting(e.target.checked)} />
          Only chats waiting for a reply
        </label>
        <ul className="mt-3 max-h-[60vh] divide-y divide-white/10 overflow-y-auto">
          {rows.length === 0 ? <li className="py-6 text-center text-sm text-smoke">No support chats yet.</li> : null}
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => pick(r.id)}
                className={`flex w-full items-start gap-3 rounded-xl px-2 py-3 text-left hover:bg-white/5 ${r.id === openId ? "bg-white/5" : ""}`}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold/15 text-sm text-gold">{r.member.name.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-bone">{r.member.name}</span>
                    <span className="shrink-0 text-xs text-smoke">{when(r.lastMessage?.at ?? null)}</span>
                  </span>
                  <span className="block truncate text-xs text-ash">
                    {r.lastMessage ? `${r.lastMessage.fromMember ? "" : "You: "}${r.lastMessage.preview}` : ""}
                  </span>
                </span>
                {r.unread > 0 ? <span className="mt-1 rounded-full bg-gold px-2 text-xs text-on-gold">{r.unread}</span> : r.awaiting ? <span className="mt-2 size-2 rounded-full bg-gold" /> : null}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex min-h-[60vh] flex-col rounded-2xl bg-ink-900 ring-1 ring-white/10">
        {open ? (
          <>
            <header className="border-b border-white/10 px-5 py-4">
              <p className="text-bone">{open.member.name}</p>
              <p className="text-sm text-ash">{open.member.email}</p>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4" style={{ maxHeight: "55vh" }}>
              {messages.map((m) => {
                const fromMember = m.author.id === open.member.id;
                return (
                  <div key={m.id} className={`flex ${fromMember ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${fromMember ? "bg-ink-950 text-bone ring-1 ring-white/10" : "bg-gold text-on-gold"}`}>
                      {!fromMember ? <p className="text-xs opacity-70">{m.author.name}</p> : null}
                      {m.photo ? <img src={m.photo.url} alt="" className="mb-1 max-h-60 rounded-lg" /> : null}
                      <p className="whitespace-pre-wrap break-words">{m.deleted ? "(removed)" : m.text}</p>
                      <p className="mt-1 text-[11px] opacity-60">{when(m.createdAt)}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <footer className="border-t border-white/10 p-4">
              {error ? <p className="mb-2 text-sm text-red-400">{error}</p> : null}
              <SavedReplies onUse={(body) => setText((t) => (t.trim() ? `${t.trimEnd()}\n\n${body}` : body))} />
              <div className="flex gap-3">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={2}
                  placeholder="Write a reply. Enter sends, Shift+Enter adds a line."
                  className="flex-1 resize-none rounded-xl bg-ink-950 px-3 py-2 text-sm text-bone ring-1 ring-white/10 placeholder:text-smoke focus:outline-none focus:ring-gold/60"
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={sending || !text.trim()}
                  className="self-end rounded-full bg-gold px-5 py-2 text-sm font-medium text-on-gold disabled:opacity-50"
                >
                  {sending ? "Sending…" : "Send"}
                </button>
              </div>
            </footer>
          </>
        ) : (
          <div className="grid flex-1 place-items-center p-8 text-center text-ash">Pick a chat to read and reply.</div>
        )}
      </section>
    </div>
  );
}
