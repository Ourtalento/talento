"use client";

import { useState } from "react";
import { Check, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { brandInputClass } from "../brand/primitives";
import { ErrorText, Spinner, ghostButton, goldButton, send, useAction } from "./form-kit";

/** Forms for the team side of the app: goals, tasks, proof review, check-ins, mentors and credits. */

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
        <select name="timeframeMonths" defaultValue="3" className={brandInputClass} aria-label="Timeframe">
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

type Row = { title: string; minutes: string; tip: string; startTime: string; dueTime: string; details: string };
const emptyRow = (): Row => ({ title: "", minutes: "30", tip: "", startTime: "", dueTime: "", details: "" });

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
        const tasks = rows
          .filter((r) => r.title.trim())
          .map((r) => ({ title: r.title, minutes: Number(r.minutes), tip: r.tip, startTime: r.startTime, dueTime: r.dueTime, details: r.details }));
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
            <div className="grid gap-2 sm:col-span-3 sm:grid-cols-2">
              <label className="text-xs text-ash">
                From (optional)
                <input type="time" value={row.startTime} onChange={(e) => update(i, { startTime: e.target.value })} className={`${brandInputClass} mt-1`} />
              </label>
              <label className="text-xs text-ash">
                To (optional)
                <input type="time" value={row.dueTime} onChange={(e) => update(i, { dueTime: e.target.value })} className={`${brandInputClass} mt-1`} />
              </label>
            </div>
            <textarea
              value={row.details}
              onChange={(e) => update(i, { details: e.target.value })}
              placeholder="What exactly should they do? (optional, shown when they open the task)"
              rows={3}
              maxLength={2000}
              className={`${brandInputClass} sm:col-span-3`}
              aria-label="Details"
            />
            <input
              value={row.tip}
              onChange={(e) => update(i, { tip: e.target.value })}
              placeholder="Short tip (optional)"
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
  callTypes: { minutes: number; credits: number }[];
  meetingUrl: string;
  availability: { day: number; start: string; end: string }[];
  timeOff: { from: string; to: string; note: string }[];
  bufferMinutes: number;
  minNoticeHours: number;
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

export function MentorProfileEditor({
  profile,
  canPublish,
  onSaved,
}: {
  profile: MentorProfileForm;
  canPublish: boolean;
  /** Called after a successful save (the mentors table closes its pop-up). */
  onSaved?: () => void;
}) {
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const offered = (minutes: number) => profile.callTypes.some((c) => c.minutes === minutes);
  // New hosts start on Monday to Friday, 10am to 4pm.
  const [hours, setHours] = useState(
    profile.availability.length ? profile.availability : [1, 2, 3, 4, 5].map((day) => ({ day, start: "10:00", end: "16:00" }))
  );
  const [timeOff, setTimeOff] = useState(profile.timeOff);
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
            offered: data.get(`offer-${minutes}`) === "on",
            credits: Number(data.get(`credits-${minutes}`)),
          })),
          meetingUrl: data.get("meetingUrl"),
          availability: hours,
          timeOff,
          bufferMinutes: Number(data.get("bufferMinutes")),
          minNoticeHours: Number(data.get("minNoticeHours")),
          published: data.get("published") === "on",
          isKickoffMentor: data.get("isKickoffMentor") === "on",
        };
        if (await run("save", () => send(`/api/coach/mentor-profiles/${profile.userId}`, "PUT", body))) {
          setSaved(true);
          onSaved?.();
        }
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
        <p className="text-sm text-ash">Call lengths they offer, and what each costs in credits.</p>
        {[15, 30, 60].map((minutes) => (
          <div key={minutes} className="grid grid-cols-[8rem_6rem] items-center gap-3">
            <label className="flex items-center gap-2 text-bone">
              <input type="checkbox" name={`offer-${minutes}`} defaultChecked={offered(minutes)} /> {minutes} min
            </label>
            <input name={`credits-${minutes}`} type="number" min={0} max={4} defaultValue={credits(minutes)} className={brandInputClass} aria-label={`${minutes}-minute credits`} />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <p className="text-sm text-ash">Meeting link: their own Google Meet, Zoom or Teams room. Every booked call uses it.</p>
        <input name="meetingUrl" type="url" defaultValue={profile.meetingUrl} placeholder="https://meet.google.com/abc-defg-hij" className={brandInputClass} />
      </div>
      <WeeklyHoursEditor hours={hours} onChange={setHours} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm text-ash">
          Gap between calls (minutes)
          <input name="bufferMinutes" type="number" min={0} max={60} defaultValue={profile.bufferMinutes} className={brandInputClass} />
        </label>
        <label className="space-y-1 text-sm text-ash">
          Earliest booking (hours from now)
          <input name="minNoticeHours" type="number" min={0} max={168} defaultValue={profile.minNoticeHours} className={brandInputClass} />
        </label>
      </div>
      <TimeOffEditor timeOff={timeOff} onChange={setTimeOff} />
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

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The hours someone takes calls, per weekday, in Lagos time. A day can have more than one block. */
function WeeklyHoursEditor({
  hours,
  onChange,
}: {
  hours: { day: number; start: string; end: string }[];
  onChange: (hours: { day: number; start: string; end: string }[]) => void;
}) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm text-ash">Hours they take calls (Lagos time)</legend>
      {order.map((day) => {
        const blocks = hours.map((h, i) => ({ ...h, i })).filter((h) => h.day === day);
        return (
          <div key={day} className="flex flex-wrap items-center gap-2">
            <span className="w-10 text-sm text-bone">{WEEKDAYS[day]}</span>
            {blocks.length ? null : <span className="text-sm text-ash">Not available</span>}
            {blocks.map((b) => (
              <span key={b.i} className="flex items-center gap-1">
                <input
                  type="time"
                  value={b.start}
                  step={900}
                  onChange={(e) => onChange(hours.map((h, i) => (i === b.i ? { ...h, start: e.target.value } : h)))}
                  className={`${brandInputClass} w-28`}
                  aria-label={`${WEEKDAYS[day]} start`}
                />
                <span className="text-ash">to</span>
                <input
                  type="time"
                  value={b.end}
                  step={900}
                  onChange={(e) => onChange(hours.map((h, i) => (i === b.i ? { ...h, end: e.target.value } : h)))}
                  className={`${brandInputClass} w-28`}
                  aria-label={`${WEEKDAYS[day]} end`}
                />
                <button type="button" onClick={() => onChange(hours.filter((_, i) => i !== b.i))} className="px-2 text-sm text-ash hover:text-bone" aria-label="Remove these hours">
                  ✕
                </button>
              </span>
            ))}
            <button type="button" onClick={() => onChange([...hours, { day, start: "10:00", end: "16:00" }])} className="text-sm text-gold hover:text-gold-bright">
              + Add hours
            </button>
          </div>
        );
      })}
    </fieldset>
  );
}

/** Days off: holidays, travel, leave. No one can book them. */
function TimeOffEditor({
  timeOff,
  onChange,
}: {
  timeOff: { from: string; to: string; note: string }[];
  onChange: (timeOff: { from: string; to: string; note: string }[]) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm text-ash">Days off</legend>
      {timeOff.map((t, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <input type="date" value={t.from} onChange={(e) => onChange(timeOff.map((x, i) => (i === index ? { ...x, from: e.target.value } : x)))} className={`${brandInputClass} w-40`} aria-label="First day off" />
          <span className="text-ash">to</span>
          <input type="date" value={t.to} onChange={(e) => onChange(timeOff.map((x, i) => (i === index ? { ...x, to: e.target.value } : x)))} className={`${brandInputClass} w-40`} aria-label="Last day off" />
          <input value={t.note} placeholder="Note (optional)" onChange={(e) => onChange(timeOff.map((x, i) => (i === index ? { ...x, note: e.target.value } : x)))} className={`${brandInputClass} w-44`} />
          <button type="button" onClick={() => onChange(timeOff.filter((_, i) => i !== index))} className="px-2 text-sm text-ash hover:text-bone" aria-label="Remove these days off">
            ✕
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...timeOff, { from: "", to: "", note: "" }])} className="text-sm text-gold hover:text-gold-bright">
        + Add days off
      </button>
    </fieldset>
  );
}
