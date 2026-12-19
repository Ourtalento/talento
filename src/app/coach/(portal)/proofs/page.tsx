import type { Metadata } from "next";
import Link from "next/link";
import { Accent } from "../../../../components/brand/primitives";
import { ProofReviewActions } from "../../../../components/coach/ShowingUpForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { requireCoach } from "../../../../lib/coaching";
import { formatDate, formatDateTime } from "../../../../lib/format";
import { deleteReviewedProofFiles, toProofView } from "../../../../lib/proofs";
import { memberScope } from "../../../../lib/showing-up-admin";
import { ProofSubmission } from "../../../../models/ProofSubmission";
import { Task } from "../../../../models/Task";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Proof review" };

export default async function ProofQueuePage() {
  const coach = await requireCoach();
  // Clear files that are past their 24 hours while we're here.
  await deleteReviewedProofFiles().catch((error) => console.error("Proof clean-up failed", error));

  const scope = await memberScope(coach);
  const allowed = await User.find(scope, { _id: 1 }).distinct("_id");
  const filter = Object.keys(scope).length ? { userId: { $in: allowed } } : {};
  const queue = await ProofSubmission.find({ ...filter, status: "in_review" }).sort({ createdAt: 1 }).limit(50);
  const users = await User.find({ _id: { $in: queue.map((p) => p.userId) } }, { firstName: 1, lastName: 1 }).lean<{ _id: unknown; firstName: string; lastName: string }[]>();
  const nameOf = new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName}`]));
  const tasks = await Task.find({ $or: queue.map((p) => ({ userId: p.userId, day: p.day })) }, { userId: 1, day: 1, title: 1 }).lean<{ userId: unknown; day: string; title: string }[]>();

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Proof review"
        title={
          <>
            Check the <Accent>work.</Accent>
          </>
        }
        description="Oldest first. Approve, or ask for more with a note: they get a push either way. Files are deleted 24 hours after review; the record stays."
      />
      <Panel title={`Waiting (${queue.length})`}>
        {queue.length ? (
          <ul className="space-y-4">
            {queue.map((doc) => {
              const p = toProofView(doc.toObject());
              const dayTasks = tasks.filter((t) => String(t.userId) === String(doc.userId) && t.day === p.day);
              return (
                <li key={p.id} className="grid gap-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10 lg:grid-cols-2">
                  <div>
                    <Link href={`/coach/members/${String(doc.userId)}`} className="text-bone hover:text-gold">
                      {nameOf.get(String(doc.userId)) ?? "Member"}
                    </Link>
                    <p className="text-sm text-ash">
                      {formatDate(p.day)} · sent {formatDateTime(p.submittedAt)}
                    </p>
                    {dayTasks.length ? (
                      <ul className="mt-3 list-inside list-disc text-sm text-ash">
                        {dayTasks.map((t, i) => (
                          <li key={i}>{t.title}</li>
                        ))}
                      </ul>
                    ) : null}
                    {p.note ? <p className="mt-3 text-sm text-bone">“{p.note}”</p> : null}
                    <p className="mt-3 flex flex-wrap gap-3 text-sm">
                      {p.files.map((f, i) => (
                        <a key={i} href={f.url ?? undefined} target="_blank" rel="noreferrer" className="text-gold underline">
                          {f.name || `File ${i + 1}`} ({f.kind})
                        </a>
                      ))}
                    </p>
                  </div>
                  <ProofReviewActions proofId={p.id} />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="All caught up" body="New proof from members shows up here." />
        )}
      </Panel>
    </div>
  );
}
