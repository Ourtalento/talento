"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { brandInputClass } from "../brand/primitives";

/** Forms for the team side of the app: goals, tasks, proof review, check-ins, mentors and credits. */

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(result?.message ?? "Something went wrong. Try again.");
  return result.data;
}

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function run<T>(key: string, task: () => Promise<T>) {
    setBusy(key);
    setError("");
    try {
      const result = await task();
      router.refresh();
      return result;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
      return null;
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

function Spinner({ on }: { on: boolean }) {
  return on ? <Loader2 className="size-4 animate-spin" /> : null;
}

export function GoalForm({ memberId }: { memberId: string }) {
  const { busy, error, run } = useAction();
  const [key, setKey] = useState(0);
  return (
    <form
      key={key}
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = Object.fromEntries(new FormData(event.currentTarget));
        if (await run("goal", () => send(`/api/coach/members/${memberId}/goals`, "POST", form))) setKey((k) => k + 1);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
        <input name="title" required placeholder="e.g. Land a remote product role" className={brandInputClass} />
        <select name="timeframeMonths" defaultValue="6" className={brandInputClass} aria-label="Timeframe">
          {[1, 3, 6, 9, 12].map((m) => (
            <option key={m} value={m}>
              {m} month{m === 1 ? "" : "s"}
            </option>
          ))}
        </select>
      </div>
      <ErrorText error={error} />
      <button type="submit" className={goldButton} disabled={!!busy}>
        <Spinner on={busy === "goal"} /> Set goal
      </button>
    </form>
  );
}

type Row = { title: string; minutes: string; tip: string };
const emptyRow = (): Row => ({ title: "", minutes: "30", tip: "" });

export function TaskComposer({
  memberId,
  goals,
  defaultDay,
}: {
  memberId: string;
  goals: { id: string; title: string }[];
  defaultDay: string;
}) {
  const { busy, error, run } = useAction();
  const [goalId, setGoalId] = useState(goals[0]?.id ?? "");
  const [day, setDay] = useState(defaultDay);
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [sent, setSent] = useState("");

  if (!goals.length) return <p className="text-sm text-ash">Set a goal first, then add tasks towards it.</p>;

  const update = (i: number, patch: Partial<Row>) => setRows((all) => all.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSent("");
        const tasks = rows.filter((r) => r.title.trim()).map((r) => ({ title: r.title, minutes: Number(r.minutes), tip: r.tip }));
        const result = await run("tasks", () => send(`/api/coach/members/${memberId}/tasks`, "POST", { goalId, day, tasks }));
        if (result) {
          setRows([emptyRow()]);
          setSent(`Added ${result.added} task${result.added === 1 ? "" : "s"}. They’ve been notified.`);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
        <select value={goalId} onChange={(e) => setGoalId(e.target.value)} className={brandInputClass} aria-label="Goal">
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        <input type="date" value={day} min={defaultDay} onChange={(e) => setDay(e.target.value)} className={brandInputClass} aria-label="Day" required />
      </div>
      <div className="space-y-3">
        {rows.map((row, i) => (
          <div key={i} className="grid gap-2 rounded-2xl bg-ink-950 p-3 ring-1 ring-white/10 sm:grid-cols-[1fr_6rem_auto]">
            <input value={row.title} onChange={(e) => update(i, { title: e.target.value })} placeholder="Task" className={brandInputClass} aria-label="Task" />
            <input
              value={row.minutes}
              onChange={(e) => update(i, { minutes: e.target.value })}
              type="number"
              min={1}
              max={480}
              className={brandInputClass}
              aria-label="Minutes"
            />
            <button
              type="button"
              aria-label="Remove task"
              className="grid size-12 place-items-center self-center rounded-full text-ash ring-1 ring-white/10 hover:text-bone"
              onClick={() => setRows((all) => (all.length > 1 ? all.filter((_, j) => j !== i) : [emptyRow()]))}
            >
              <X className="size-4" />
            </button>
            <input
              value={row.tip}
              onChange={(e) => update(i, { tip: e.target.value })}
              placeholder="Tip (optional)"
              className={`${brandInputClass} sm:col-span-3`}
              aria-label="Tip"
            />
          </div>
        ))}
      </div>
      <ErrorText error={error} />
      {sent ? <p className="text-sm text-gold">{sent}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={ghostButton} onClick={() => setRows((all) => [...all, emptyRow()])} disabled={rows.length >= 20}>
          <Plus className="size-4" /> Another task
        </button>
        <button type="submit" className={goldButton} disabled={!!busy}>
          <Spinner on={busy === "tasks"} /> Add tasks
        </button>
      </div>
    </form>
  );
}

export function DeleteTaskButton({ taskId }: { taskId: string }) {
  const { busy, run } = useAction();
  return (
    <button
      type="button"
      aria-label="Delete task"
      disabled={!!busy}
      className="grid size-8 place-items-center rounded-full text-smoke hover:text-red-400"
      onClick={() => {
        if (window.confirm("Delete this task?")) run("delete", () => send(`/api/coach/tasks/${taskId}`, "DELETE"));
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
    </button>
  );
}

export function TaskImport() {
  const { busy, error, run } = useAction();
  const [result, setResult] = useState<{ added: number; members: number; errors: { row: number; message: string }[] } | null>(null);
  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setResult(null);
        const file = (new FormData(event.currentTarget).get("file") as File | null) ?? null;
        if (!file || !file.size) return;
        const csv = await file.text();
        const outcome = await run("import", () => send("/api/coach/tasks/import", "POST", { csv }));
        if (outcome) setResult(outcome);
      }}
    >
      <input
        name="file"
        type="file"
        accept=".csv,text/csv"
        required
        className="block w-full text-sm text-ash file:mr-4 file:rounded-full file:border-0 file:bg-gold file:px-4 file:py-2 file:text-on-gold"
      />
      <ErrorText error={error} />
      <button type="submit" className={goldButton} disabled={!!busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Import tasks
      </button>
      {result ? (
        <div className="rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
          <p className="text-bone">
            Added {result.added} task{result.added === 1 ? "" : "s"} for {result.members} member{result.members === 1 ? "" : "s"}.
          </p>
          {result.errors.length ? (
            <>
              <p className="mt-3 text-sm text-red-400">
                {result.errors.length} row{result.errors.length === 1 ? " was" : "s were"} skipped:
              </p>
              <ul className="mt-2 space-y-1 text-sm text-ash">
                {result.errors.map((e) => (
                  <li key={e.row}>
                    Row {e.row}: {e.message}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

export function ProofReviewActions({ proofId }: { proofId: string }) {
  const { busy, error, run } = useAction();
  const [feedback, setFeedback] = useState("");
  return (
    <div className="space-y-3">
      <textarea
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        rows={2}
        placeholder="Feedback (needed when asking for more)"
        className={brandInputClass}
        aria-label="Feedback"
      />
      <ErrorText error={error} />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={goldButton}
          disabled={!!busy}
          onClick={() => run("approve", () => send(`/api/coach/proofs/${proofId}`, "POST", { action: "approve", feedback }))}
        >
          {busy === "approve" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Approve
        </button>
        <button
          type="button"
          className={ghostButton}
          disabled={!!busy}
          onClick={() => run("more", () => send(`/api/coach/proofs/${proofId}`, "POST", { action: "request_changes", feedback }))}
        >
          <Spinner on={busy === "more"} /> Ask for more
        </button>
      </div>
    </div>
  );
}

export function CheckInReply({ checkInId, existing }: { checkInId: string; existing: string }) {
  const { busy, error, run } = useAction();
  const [reply, setReply] = useState(existing);
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        run("reply", () => send(`/api/coach/app-check-ins/${checkInId}`, "POST", { reply }));
      }}
    >
      <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} placeholder="Reply to their check-in" className={brandInputClass} aria-label="Reply" />
      <ErrorText error={error} />
      <button type="submit" className={ghostButton} disabled={!!busy || !reply.trim()}>
        <Spinner on={!!busy} /> {existing ? "Update reply" : "Send reply"}
      </button>
    </form>
  );
}

export function CreditGrantForm({ memberId }: { memberId: string }) {
  const { busy, error, run } = useAction();
  const [key, setKey] = useState(0);
  return (
    <form
      key={key}
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = Object.fromEntries(new FormData(event.currentTarget));
        if (await run("credits", () => send(`/api/coach/members/${memberId}/credits`, "POST", { amount: Number(form.amount), reason: form.reason }))) {
          setKey((k) => k + 1);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
        <input name="amount" type="number" min={-10} max={20} defaultValue={1} required className={brandInputClass} aria-label="Credits" />
        <input name="reason" required placeholder="Reason, e.g. call cut short" className={brandInputClass} aria-label="Reason" />
      </div>
      <ErrorText error={error} />
      <button type="submit" className={ghostButton} disabled={!!busy}>
        <Spinner on={!!busy} /> Give credits this month
      </button>
    </form>
  );
}

export function ActionItemsForm({ bookingId, existing }: { bookingId: string; existing: string[] }) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState(existing.join("\n"));
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        run("items", () => send(`/api/coach/mentor-bookings/${bookingId}`, "PATCH", { actionItems: text }));
      }}
    >
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Action items, one per line" className={brandInputClass} aria-label="Action items" />
      <ErrorText error={error} />
      <button type="submit" className={ghostButton} disabled={!!busy}>
        <Spinner on={!!busy} /> Save action items
      </button>
    </form>
  );
}

export type MentorProfileForm = {
  userId: string;
  headline: string;
  bio: string;
  expertise: string[];
  tags: string[];
  languages: string[];
  callTypes: { minutes: number; calEventTypeId: number; credits: number }[];
  published: boolean;
  isKickoffMentor: boolean;
};

const EXPERTISE = [
  ["career", "Career"],
  ["business", "Business"],
  ["brand", "Personal brand"],
  ["tech", "Tech"],
  ["faith", "Faith & purpose"],
] as const;

export function MentorProfileEditor({ profile, canPublish }: { profile: MentorProfileForm; canPublish: boolean }) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const eventId = (minutes: number) => profile.callTypes.find((c) => c.minutes === minutes)?.calEventTypeId ?? "";
  const credits = (minutes: number) => profile.callTypes.find((c) => c.minutes === minutes)?.credits ?? (minutes === 60 ? 2 : 1);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaved(false);
        const data = new FormData(event.currentTarget);
        const body = {
          headline: data.get("headline"),
          bio: data.get("bio"),
          expertise: data.getAll("expertise"),
          tags: data.get("tags"),
          languages: data.get("languages"),
          callTypes: [15, 30, 60].map((minutes) => ({
            minutes,
            calEventTypeId: data.get(`event-${minutes}`),
            credits: Number(data.get(`credits-${minutes}`)),
          })),
          published: data.get("published") === "on",
          isKickoffMentor: data.get("isKickoffMentor") === "on",
        };
        if (await run("save", () => send(`/api/coach/mentor-profiles/${profile.userId}`, "PUT", body))) setSaved(true);
      }}
    >
      <input name="headline" defaultValue={profile.headline} placeholder="Headline, e.g. Product manager at a fintech" className={brandInputClass} />
      <textarea name="bio" defaultValue={profile.bio} rows={4} placeholder="About: how they help and who they've helped" className={brandInputClass} />
      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-2 text-sm text-ash">Expertise</legend>
        {EXPERTISE.map(([value, label]) => (
          <label key={value} className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-bone ring-1 ring-white/15">
            <input type="checkbox" name="expertise" value={value} defaultChecked={profile.expertise.includes(value)} /> {label}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <input name="tags" defaultValue={profile.tags.join(", ")} placeholder="Tags, comma separated" className={brandInputClass} />
        <input name="languages" defaultValue={profile.languages.join(", ")} placeholder="Languages, comma separated" className={brandInputClass} />
      </div>
      <div className="space-y-2">
        <p className="text-sm text-ash">Call lengths: the cal.com event type ID for each length they offer (leave blank to not offer it), and its cost in credits.</p>
        {[15, 30, 60].map((minutes) => (
          <div key={minutes} className="grid grid-cols-[5rem_1fr_6rem] items-center gap-3">
            <span className="text-bone">{minutes} min</span>
            <input name={`event-${minutes}`} defaultValue={eventId(minutes)} inputMode="numeric" placeholder="Event type ID" className={brandInputClass} aria-label={`${minutes}-minute event type ID`} />
            <input name={`credits-${minutes}`} type="number" min={0} max={4} defaultValue={credits(minutes)} className={brandInputClass} aria-label={`${minutes}-minute credits`} />
          </div>
        ))}
      </div>
      {canPublish ? (
        <div className="flex flex-wrap gap-4 text-sm text-bone">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="published" defaultChecked={profile.published} /> Listed in the app
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isKickoffMentor" defaultChecked={profile.isKickoffMentor} /> Takes free kickoff calls
          </label>
        </div>
      ) : null}
      <ErrorText error={error} />
      {saved ? <p className="text-sm text-gold">Saved.</p> : null}
      <button type="submit" className={goldButton} disabled={!!busy}>
        <Spinner on={!!busy} /> Save profile
      </button>
    </form>
  );
}
