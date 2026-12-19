import type { Metadata } from "next";
import Link from "next/link";
import { Accent } from "../../../../components/brand/primitives";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { brandInputClass } from "../../../../components/brand/primitives";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { lagosDay } from "../../../../lib/lagos-time";
import { memberScope } from "../../../../lib/showing-up-admin";
import { Goal } from "../../../../models/Goal";
import { ProofSubmission } from "../../../../models/ProofSubmission";
import { Task } from "../../../../models/Task";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Members" };

type Member = { _id: unknown; firstName: string; lastName: string; email: string };

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const coach = await requireCoach();
  const { q = "" } = await searchParams;
  const scope = await memberScope(coach);
  const search = q.trim()
    ? { $or: ["firstName", "lastName", "email"].map((field) => ({ [field]: new RegExp(escapeRegExp(q.trim()), "i") })) }
    : {};
  // Without a search, show people who are using the app: anyone with a goal.
  const withGoals = q.trim() ? null : await Goal.distinct("userId", { status: "active" });
  const members = await User.find(
    { $and: [scope, search, { role: "student" }, withGoals ? { _id: { $in: withGoals } } : {}] },
    { firstName: 1, lastName: 1, email: 1 }
  )
    .sort({ firstName: 1 })
    .limit(100)
    .lean<Member[]>();

  const ids = members.map((m) => m._id);
  const today = lagosDay();
  const [todayTasks, waiting] = await Promise.all([
    Task.aggregate<{ _id: unknown; total: number; done: number }>([
      { $match: { userId: { $in: ids }, day: today } },
      { $group: { _id: "$userId", total: { $sum: 1 }, done: { $sum: { $cond: ["$done", 1, 0] } } } },
    ]),
    ProofSubmission.aggregate<{ _id: unknown; count: number }>([
      { $match: { userId: { $in: ids }, status: "in_review" } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
    ]),
  ]);
  const todayOf = new Map(todayTasks.map((t) => [String(t._id), t]));
  const waitingOf = new Map(waiting.map((w) => [String(w._id), w.count]));

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Members"
        title={
          <>
            Goals and <Accent>daily tasks.</Accent>
          </>
        }
        description={
          isLeadOrAdmin(coach)
            ? "Set goals and tasks for anyone in the app, one at a time or from a spreadsheet. They get a push when you do."
            : "Your mentees: people you've had a call or programme with. Add tasks after a call and they get a push."
        }
      />

      <Panel
        title={q ? `Results for “${q}”` : "Members working on a goal"}
        action={
          <Link href="/coach/members/import" className="rounded-full px-4 py-2 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60">
            Import from spreadsheet
          </Link>
        }
      >
        <form className="mb-6">
          <input name="q" defaultValue={q} placeholder="Search by name or email" className={brandInputClass} />
        </form>
        {members.length ? (
          <ul className="divide-y divide-white/10">
            {members.map((m) => {
              const t = todayOf.get(String(m._id));
              const w = waitingOf.get(String(m._id));
              return (
                <li key={String(m._id)}>
                  <Link href={`/coach/members/${String(m._id)}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:text-gold">
                    <span>
                      <span className="block text-bone">
                        {m.firstName} {m.lastName}
                      </span>
                      <span className="block text-sm text-ash">{m.email}</span>
                    </span>
                    <span className="flex gap-3 text-xs text-smoke">
                      {t ? <span>Today {t.done}/{t.total}</span> : <span>No tasks today</span>}
                      {w ? <span className="text-gold">{w} proof to review</span> : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No one here yet" body={q ? "Try another name or email." : "Members appear once they set a goal in the app. Search to find anyone else."} />
        )}
      </Panel>
    </div>
  );
}
