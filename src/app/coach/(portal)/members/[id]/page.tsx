import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { Accent } from "../../../../../components/brand/primitives";
import {
  CheckInReply,
  CreditGrantForm,
  DeleteTaskButton,
  GoalForm,
  ProofReviewActions,
  TaskComposer,
} from "../../../../../components/coach/ShowingUpForms";
import { EmptyState, Panel } from "../../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../../components/portal/DashboardHeading";
import { getCallCredits } from "../../../../../lib/call-credits";
import { isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { formatDate, formatDateTime } from "../../../../../lib/format";
import { addDays, lagosDay } from "../../../../../lib/lagos-time";
import { getProgress } from "../../../../../lib/progress";
import { toProofView } from "../../../../../lib/proofs";
import { setupAnswerRows } from "../../../../../lib/setup-answers";
import { canManageMember } from "../../../../../lib/showing-up-admin";
import { Goal } from "../../../../../models/Goal";
import { MentorBooking } from "../../../../../models/MentorBooking";
import { ProofSubmission } from "../../../../../models/ProofSubmission";
import { Task } from "../../../../../models/Task";
import { User } from "../../../../../models/User";
import { WeeklyCheckIn } from "../../../../../models/WeeklyCheckIn";

export const metadata: Metadata = { title: "Member" };

const AUTHOR: Record<string, string> = { user: "Them", team: "Team", mentor: "Mentor" };
const MOOD: Record<string, string> = { rough: "😣 Rough", meh: "😕 Meh", okay: "🙂 Okay", good: "😊 Good", great: "🤩 Great" };

type TaskRow = {
  _id: unknown;
  goalId: unknown;
  day: string;
  title: string;
  minutes: number;
  done: boolean;
  tip?: string;
  startTime?: string | null;
  dueTime?: string | null;
  createdBy?: { kind?: string };
};

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const coach = await requireCoach();
  const { id } = await params;
  if (!(await canManageMember(coach, id))) notFound();
  const member = await User.findById(id);
  if (!member) notFound();

  const today = lagosDay();
  const [goals, tasks, progress, proofs, checkIns, bookings, credits] = await Promise.all([
    Goal.find({ userId: id, status: { $ne: "archived" } }).sort({ createdAt: -1 }).lean<{ _id: unknown; title: string; status: string; timeframeMonths: number; createdBy?: { kind?: string }; createdAt: Date }[]>(),
    Task.find({ userId: id, day: { $gte: addDays(today, -6), $lte: addDays(today, 14) } }).sort({ day: 1, position: 1 }).lean<TaskRow[]>(),
    getProgress(id),
    ProofSubmission.find({ userId: id }).sort({ day: -1 }).limit(10),
    WeeklyCheckIn.find({ userId: id }).sort({ weekOf: -1 }).limit(6).lean<{ _id: unknown; weekOf: string; mood: string; energy: string; wins: string; blockers: string; focus: string[]; coachReply: string }[]>(),
    MentorBooking.find({ userId: id }).sort({ startsAt: -1 }).limit(10).lean<{ _id: unknown; mentorId: unknown; minutes: number; startsAt: Date; status: string; credits: number; creditsRefunded: boolean }[]>(),
    getCallCredits(member),
  ]);
  // Setup answers live on the profile and on the first goal they set in the app.
  const firstGoal = await Goal.findOne({ userId: id, "createdBy.kind": { $in: ["user", null] } })
    .sort({ createdAt: 1 })
    .lean<{ title: string; focus?: string; challenge?: string; level?: string; weeklyHours?: string; blockers?: string[] }>();
  const answers = setupAnswerRows(member.toObject(), firstGoal);
  const mentors = await User.find({ _id: { $in: bookings.map((b) => b.mentorId) } }, { firstName: 1, lastName: 1 }).lean<{ _id: unknown; firstName: string; lastName: string }[]>();
  const mentorName = new Map(mentors.map((m) => [String(m._id), `${m.firstName} ${m.lastName}`]));

  const days = [...new Set(tasks.map((t) => t.day))];
  const goalTitle = new Map(goals.map((g) => [String(g._id), g.title]));
  const activeGoals = goals.filter((g) => g.status === "active").map((g) => ({ id: String(g._id), title: g.title }));

  return (
    <div className="space-y-8">
      <Link href="/coach/members" className="inline-flex items-center gap-2 text-sm text-ash hover:text-bone">
        <ArrowLeft className="size-4" /> Members
      </Link>
      <DashboardHeading
        eyebrow={member.email}
        title={
          <>
            {member.firstName} <Accent>{member.lastName}</Accent>
          </>
        }
        action={
          <a
            href={`/api/coach/members/${String(member._id)}/logbook`}
            className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm text-bone ring-1 ring-white/15 transition hover:ring-gold/60"
          >
            <Download className="size-4" /> Download logbook
          </a>
        }
        description={`Streak ${progress.streakDays} day${progress.streakDays === 1 ? "" : "s"} · Growth Score ${progress.score} (${progress.weeklyChange >= 0 ? "+" : ""}${progress.weeklyChange} this week) · ${progress.month.showedUp} days shown up and ${progress.month.missed} missed this month`}
      />

      <Panel title="Setup answers">
        {answers.length ? (
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
            {answers.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-smoke">{label}</dt>
                <dd className="text-bone">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-ash">They haven&apos;t answered the setup questions in the app yet.</p>
        )}
      </Panel>

      <div className="grid gap-8 2xl:grid-cols-2">
        <Panel title="Goals">
          {goals.length ? (
            <ul className="mb-6 space-y-2">
              {goals.map((g) => (
                <li key={String(g._id)} className="rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                  <span className="block text-bone">{g.title}</span>
                  <span className="mt-1 block text-xs text-smoke">
                    {g.status === "active" ? `${g.timeframeMonths} mo` : g.status} · by {AUTHOR[g.createdBy?.kind ?? "user"].toLowerCase()} · {formatDate(g.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-6 text-sm text-ash">No goal yet.</p>
          )}
          <GoalForm memberId={id} />
        </Panel>

        <Panel title="Add tasks">
          <TaskComposer memberId={id} goals={activeGoals} defaultDay={today} />
        </Panel>
      </div>

      <Panel title="Tasks, last week to the next two">
        {days.length ? (
          <div className="space-y-6">
            {days.map((day) => (
              <div key={day}>
                <p className="mb-2 text-sm text-ash">{day === today ? `Today, ${formatDate(day)}` : formatDate(day)}</p>
                <ul className="space-y-1">
                  {tasks
                    .filter((t) => t.day === day)
                    .map((t) => (
                      <li key={String(t._id)} className="flex items-center gap-3 rounded-xl px-3 py-2 ring-1 ring-white/5">
                        <span className={`size-2.5 shrink-0 rounded-full ${t.done ? "bg-gold" : day < today ? "bg-red-400" : "bg-white/20"}`} />
                        <span className={`min-w-0 flex-1 ${t.done ? "text-ash line-through" : "text-bone"}`}>{t.title}</span>
                        <span className="text-xs text-smoke">
                          {[
                            goalTitle.get(String(t.goalId)),
                            t.startTime && t.dueTime ? `${t.startTime}–${t.dueTime}` : t.dueTime ? `by ${t.dueTime}` : t.startTime ? `from ${t.startTime}` : null,
                            `${t.minutes} min`,
                            AUTHOR[t.createdBy?.kind ?? "user"],
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {t.createdBy?.kind !== "user" && day >= today ? <DeleteTaskButton taskId={String(t._id)} /> : null}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No tasks" body="Nothing in the last week or the next two. Add some above." />
        )}
      </Panel>

      <div className="grid gap-8 2xl:grid-cols-2">
        <Panel title="Proof">
          {proofs.length ? (
            <ul className="space-y-4">
              {proofs.map((doc) => {
                const p = toProofView(doc.toObject());
                return (
                  <li key={p.id} className="rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                    <p className="text-bone">
                      {formatDate(p.day)} · <span className="text-sm text-ash">{p.status === "in_review" ? "Waiting for review" : p.status === "approved" ? "Approved" : "Asked for more"}</span>
                    </p>
                    {p.note ? <p className="mt-1 text-sm text-ash">“{p.note}”</p> : null}
                    <p className="mt-2 flex flex-wrap gap-3 text-sm">
                      {p.filesDeleted ? (
                        <span className="text-smoke">Files deleted after review</span>
                      ) : (
                        p.files.map((f, i) => (
                          <a key={i} href={f.url ?? undefined} target="_blank" rel="noreferrer" className="text-gold underline">
                            {f.name || `File ${i + 1}`}
                          </a>
                        ))
                      )}
                    </p>
                    {p.feedback ? <p className="mt-2 text-sm text-ash">Feedback: {p.feedback}</p> : null}
                    {p.status === "in_review" ? (
                      <div className="mt-3">
                        <ProofReviewActions proofId={p.id} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ash">No proof sent yet.</p>
          )}
        </Panel>

        <Panel title="Sunday check-ins">
          {checkIns.length ? (
            <ul className="space-y-4">
              {checkIns.map((c) => (
                <li key={String(c._id)} className="rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                  <p className="text-bone">
                    Week of {formatDate(c.weekOf)} · {MOOD[c.mood]} · {c.energy} energy
                  </p>
                  {c.wins ? <p className="mt-1 text-sm text-ash">Wins: {c.wins}</p> : null}
                  {c.blockers ? <p className="mt-1 text-sm text-ash">Blockers: {c.blockers}</p> : null}
                  {c.focus.length ? <p className="mt-1 text-sm text-ash">Next week: {c.focus.join(", ")}</p> : null}
                  <CheckInReply checkInId={String(c._id)} existing={c.coachReply} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ash">No check-ins yet.</p>
          )}
        </Panel>
      </div>

      <Panel title={`Mentor calls · ${credits.available} credit${credits.available === 1 ? "" : "s"} left this month`}>
        <p className="mb-4 text-sm text-ash">
          {credits.allowance} from membership{credits.granted ? `, ${credits.granted > 0 ? "+" : ""}${credits.granted} given by the team` : ""}, {credits.used} used.
        </p>
        {bookings.length ? (
          <ul className="mb-6 divide-y divide-white/10">
            {bookings.map((b) => (
              <li key={String(b._id)} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                <span className="text-bone">
                  {b.minutes} min with {mentorName.get(String(b.mentorId)) ?? "a mentor"}
                </span>
                <span className="text-ash">
                  {formatDateTime(b.startsAt)} · {b.status === "cancelled" ? (b.creditsRefunded ? "Cancelled, refunded" : "Cancelled late") : `${b.credits} credit${b.credits === 1 ? "" : "s"}`}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {isLeadOrAdmin(coach) ? <CreditGrantForm memberId={id} /> : null}
      </Panel>
    </div>
  );
}
