"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Check, Loader2, Paperclip, Trash2 } from "lucide-react";
import { brandInputClass } from "../brand/primitives";
import { getBrandBuildPhase, getInstalmentsNeededForWeek, isWeekLocked, phaseLabel, programmeWeeks } from "../../lib/offers";

async function send(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message ?? "Something went wrong. Try again.");
  return result.data;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function run(key: string, task: () => Promise<unknown>) {
    setBusy(key);
    setError("");
    try {
      await task();
      router.refresh();
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { busy, error, run };
}

const goldButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gold px-5 text-sm font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-60";
const ghostButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm text-bone ring-1 ring-white/15 transition hover:ring-gold/60 disabled:opacity-60";

function ErrorText({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="text-sm text-red-400">
      {error}
    </p>
  ) : null;
}

export function CoachLoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await send("/api/coach/auth/login", json("POST", Object.fromEntries(new FormData(event.currentTarget))));
      router.replace(data.redirectTo ?? "/coach");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't sign in.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <label className="block">
        <span className="mb-2 block text-sm text-ash">Email</span>
        <input name="email" type="email" required autoComplete="email" className={brandInputClass} />
      </label>
      <label className="block">
        <span className="mb-2 block text-sm text-ash">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className={brandInputClass} />
      </label>
      <ErrorText error={error} />
      <button type="submit" disabled={busy} className={`${goldButton} h-12 w-full`}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        {busy ? "Signing in…" : "Sign in to the coach portal"}
      </button>
    </form>
  );
}

export function EngagementControls({
  engagementId,
  offer,
  status,
  currentWeek,
  founderTrack,
  coachNotes,
  coachId,
  coaches,
  canAssign,
  payment,
}: {
  engagementId: string;
  offer: string;
  status: string;
  currentWeek: number;
  founderTrack: boolean;
  coachNotes: string;
  coachId: string | null;
  coaches: { id: string; name: string; active: boolean }[];
  canAssign: boolean;
  payment: { plan: string; instalmentCount?: number | null; instalmentsPaid: number; totalWeeks?: number | null };
}) {
  const { busy, error, run } = useAction();
  const [notes, setNotes] = useState(coachNotes);
  const [savedNotes, setSavedNotes] = useState(false);
  const patch = (key: string, body: unknown) =>
    run(key, () => send(`/api/coach/engagements/${engagementId}`, json("PATCH", body)));
  const closed = status === "completed" || status === "cancelled";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {!closed && status !== "in_progress" ? (
          <button type="button" className={goldButton} disabled={!!busy} onClick={() => patch("start", { action: "start" })}>
            {busy === "start" ? <Loader2 className="size-4 animate-spin" /> : null} Start programme
          </button>
        ) : null}
        {!closed ? (
          <button
            type="button"
            className={status === "in_progress" ? goldButton : ghostButton}
            disabled={!!busy}
            onClick={() => {
              if (window.confirm(offer === "audit" ? "Mark the audit complete? The client gets an email. Their 14-day Brand Build credit runs from their first session (or from now, if no session was recorded)." : "Mark Brand Build complete?")) {
                patch("complete", { action: "complete" });
              }
            }}
          >
            {busy === "complete" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Mark complete
          </button>
        ) : (
          <button type="button" className={ghostButton} disabled={!!busy} onClick={() => patch("reopen", { action: "reopen" })}>
            Reopen
          </button>
        )}
        {!closed ? (
          <button
            type="button"
            className={`${ghostButton} text-red-300`}
            disabled={!!busy}
            onClick={() => window.confirm("Cancel this engagement? Refunds are handled in Paystack.") && patch("cancel", { action: "cancel" })}
          >
            Cancel
          </button>
        ) : null}
      </div>

      {offer === "brand_build" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm text-ash">Current week</span>
            <select
              value={currentWeek}
              disabled={!!busy || closed}
              onChange={(event) => patch("week", { currentWeek: Number(event.target.value) })}
              className={brandInputClass}
            >
              <option value={0}>Not started</option>
              {Array.from({ length: programmeWeeks(payment) }, (_, index) => index + 1).map((week) => {
                const locked = isWeekLocked(payment, week);
                return (
                  <option key={week} value={week} disabled={locked}>
                    Week {week} · {phaseLabel(getBrandBuildPhase(week, payment), payment)}
                    {locked ? ` (after instalment ${getInstalmentsNeededForWeek(payment, week)})` : ""}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="flex items-center gap-3 self-end rounded-2xl bg-ink-950 px-4 py-3.5 ring-1 ring-white/10">
            <input
              type="checkbox"
              checked={founderTrack}
              disabled={!!busy}
              onChange={(event) => patch("founder", { founderTrack: event.target.checked })}
              className="size-4 accent-[#F5B83D]"
            />
            <span className="text-sm text-bone">Founder track (offer design and monetisation)</span>
          </label>
        </div>
      ) : null}

      {canAssign ? (
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Coach</span>
          <select
            value={coachId ?? ""}
            disabled={!!busy}
            onChange={(event) => patch("coach", { coachId: event.target.value || null })}
            className={brandInputClass}
          >
            <option value="">Lead coach</option>
            {coaches
              .filter((member) => member.active || member.id === coachId)
              .map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
          </select>
        </label>
      ) : null}

      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (await patch("notes", { coachNotes: notes })) setSavedNotes(true);
        }}
        className="space-y-3"
      >
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Private coach notes</span>
          <textarea
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              setSavedNotes(false);
            }}
            rows={5}
            className={brandInputClass}
            placeholder="Only coaches can see these."
          />
        </label>
        <button type="submit" className={ghostButton} disabled={!!busy}>
          {busy === "notes" ? <Loader2 className="size-4 animate-spin" /> : null}
          {savedNotes ? "Saved" : "Save notes"}
        </button>
      </form>
      <ErrorText error={error} />
    </div>
  );
}

export function SessionActions({ engagementId, sessionId, status }: { engagementId: string; sessionId: string; status: string }) {
  const { busy, error, run } = useAction();
  if (status !== "scheduled") return null;
  const patch = (next: string) =>
    run(next, () => send(`/api/coach/engagements/${engagementId}/sessions/${sessionId}`, json("PATCH", { status: next })));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="rounded-full px-3 py-1.5 text-xs text-bone ring-1 ring-white/15 hover:ring-gold/60" disabled={!!busy} onClick={() => patch("completed")}>
        Mark done
      </button>
      <button type="button" className="rounded-full px-3 py-1.5 text-xs text-ash ring-1 ring-white/10 hover:text-bone" disabled={!!busy} onClick={() => patch("cancelled")}>
        Cancelled
      </button>
      <ErrorText error={error} />
    </div>
  );
}

const DELIVERABLE_OPTIONS: [string, string][] = [
  ["audit_report", "Audit report"],
  ["positioning", "Positioning statement"],
  ["messaging", "Messaging framework"],
  ["content_pillars", "Content pillars"],
  ["content_plan", "60-day content calendar"],
  ["roadmap", "90-day roadmap"],
  ["offer", "Offer design"],
  ["other", "Other resource"],
];

export function DeliverableComposer({ engagementId, defaultType }: { engagementId: string; defaultType: string }) {
  const { busy, error, run } = useAction();
  const [fileName, setFileName] = useState("");
  const [formKey, setFormKey] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const ok = await run("add", () => send(`/api/coach/engagements/${engagementId}/deliverables`, { method: "POST", body: form }));
    if (ok) {
      setFileName("");
      setFormKey((key) => key + 1);
    }
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_1.4fr]">
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Type</span>
          <select name="type" defaultValue={defaultType} className={brandInputClass}>
            {DELIVERABLE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Title</span>
          <input name="title" required className={brandInputClass} placeholder="Your positioning statement" />
        </label>
      </div>
      <label className="block">
        <span className="mb-2 block text-sm text-ash">Content</span>
        <textarea name="body" rows={6} className={brandInputClass} placeholder="Write it here, or attach a file or link below." />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm text-ash">Link (Google Doc, Notion, Canva…)</span>
          <input name="linkUrl" type="url" className={brandInputClass} placeholder="https://" />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm text-ash">File (up to 15 MB)</span>
          <span className={`${brandInputClass} flex cursor-pointer items-center gap-2 text-ash`}>
            <Paperclip className="size-4 text-gold" />
            <span className="truncate">{fileName || "Attach a PDF, doc or image"}</span>
            <input
              name="file"
              type="file"
              className="sr-only"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
              onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
            />
          </span>
        </label>
      </div>
      <label className="flex items-center gap-3 text-sm text-ash">
        <input type="checkbox" name="notify" value="true" defaultChecked className="size-4 accent-[#F5B83D]" />
        Email the client that it&apos;s ready
      </label>
      <ErrorText error={error} />
      <button type="submit" className={goldButton} disabled={!!busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null} Add to Brand Vault
      </button>
    </form>
  );
}

export function DeleteDeliverableButton({ deliverableId }: { deliverableId: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-label="Remove deliverable"
        disabled={!!busy}
        onClick={() =>
          window.confirm("Remove this from the client's Brand Vault?") &&
          run("delete", () => send(`/api/coach/deliverables/${deliverableId}`, { method: "DELETE" }))
        }
        className="grid size-9 place-items-center rounded-full text-ash ring-1 ring-white/10 hover:text-red-300"
      >
        <Trash2 className="size-4" />
      </button>
      <ErrorText error={error} />
    </span>
  );
}

export function CheckInReplyForm({ checkInId, existing }: { checkInId: string; existing: string }) {
  const { busy, error, run } = useAction();
  const [reply, setReply] = useState(existing);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run("reply", () => send(`/api/coach/check-ins/${checkInId}/reply`, json("POST", { reply })));
      }}
      className="space-y-3"
    >
      <textarea
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        rows={3}
        required
        className={brandInputClass}
        placeholder="Celebrate the win, unblock the blocker, sharpen the next step."
      />
      <ErrorText error={error} />
      <button type="submit" className={existing ? ghostButton : goldButton} disabled={!!busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        {existing ? "Update reply" : "Send reply"}
      </button>
    </form>
  );
}

export function TeamManager({
  coaches,
}: {
  coaches: { id: string; name: string; email: string; role: string; isLeadCoach: boolean; active: boolean }[];
}) {
  const { busy, error, run } = useAction();
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="space-y-8">
      <ul className="divide-y divide-white/10 rounded-2xl ring-1 ring-white/10">
        {coaches.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center gap-4 p-4">
            <span className="grid size-10 place-items-center rounded-full bg-gold/15 font-display text-gold">
              {member.name.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-bone">{member.name}</span>
              <span className="block truncate text-sm text-ash">{member.email}</span>
            </span>
            <span className="text-xs text-smoke">
              {member.isLeadCoach ? "Lead coach" : member.role === "admin" ? "Admin" : member.active ? "Coach" : "Deactivated"}
            </span>
            {member.role === "coach" && !member.isLeadCoach ? (
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-xs text-bone ring-1 ring-white/15 hover:ring-gold/60"
                disabled={!!busy}
                onClick={() => run(member.id, () => send(`/api/coach/team/${member.id}`, json("PATCH", { active: !member.active })))}
              >
                {member.active ? "Deactivate" : "Reactivate"}
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      <form
        key={formKey}
        onSubmit={async (event) => {
          event.preventDefault();
          const ok = await run("add", () => send("/api/coach/team", json("POST", Object.fromEntries(new FormData(event.currentTarget)))));
          if (ok) setFormKey((key) => key + 1);
        }}
        className="space-y-4"
      >
        <p className="font-display text-lg text-bone">Add a coach</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <input name="firstName" required placeholder="First name" className={brandInputClass} />
          <input name="lastName" required placeholder="Last name" className={brandInputClass} />
          <input name="email" type="email" required placeholder="coach@ourtalento.com" className={brandInputClass} />
          <input name="password" type="text" required minLength={10} placeholder="Temporary password (10+ characters)" className={brandInputClass} />
        </div>
        <p className="text-xs text-smoke">Share the temporary password privately. They sign in at /coach/login.</p>
        <ErrorText error={error} />
        <button type="submit" className={goldButton} disabled={!!busy}>
          {busy === "add" ? <Loader2 className="size-4 animate-spin" /> : null} Add coach
        </button>
      </form>
    </div>
  );
}

/** Lead coach: confirm or dismiss a manual (bank transfer) payment request. */
export function ManualPaymentActions({ orderId, amount }: { orderId: string; amount: string }) {
  const { busy, error, run } = useAction();
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => {
            if (!window.confirm(`Confirm you've received ${amount}? The client gets their receipt and links by email.`)) return;
            run("confirm", () => send(`/api/coach/payments/${orderId}`, json("POST", { action: "confirm" })));
          }}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-gold px-4 text-sm font-medium text-on-gold hover:bg-gold-bright disabled:opacity-60"
        >
          {busy === "confirm" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
          Payment received
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => {
            if (!window.confirm("Dismiss this request? Use this if the client didn't pay.")) return;
            run("dismiss", () => send(`/api/coach/payments/${orderId}`, json("POST", { action: "dismiss" })));
          }}
          className="inline-flex h-10 items-center rounded-full px-4 text-sm text-ash ring-1 ring-white/15 hover:text-bone disabled:opacity-60"
        >
          Dismiss
        </button>
      </div>
      {error ? <p role="alert" className="text-xs text-red-400">{error}</p> : null}
    </div>
  );
}
