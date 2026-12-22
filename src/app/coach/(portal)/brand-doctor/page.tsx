import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { BrandDoctorEditor, MarkSeenForm } from "../../../../components/coach/BrandDoctorForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { getBrandDoctorForm, listSubmissions } from "../../../../lib/brand-doctor";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { connectToDatabase } from "../../../../lib/db";
import { formatDateTime } from "../../../../lib/format";

export const metadata: Metadata = { title: "Brand Doctor" };

export default async function BrandDoctorPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  await connectToDatabase();
  const [form, submissions] = await Promise.all([getBrandDoctorForm(), listSubmissions()]);
  const fresh = submissions.filter((s) => s.status === "new");
  const seen = submissions.filter((s) => s.status !== "new");

  const card = (s: (typeof submissions)[number]) => (
    <li key={s.id} className="space-y-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href={`/coach/members/${s.memberId}`} className="text-bone hover:text-gold">
            {s.name}
          </Link>
          <p className="text-sm text-ash">{s.email}</p>
        </div>
        <p className="text-sm text-ash">
          {formatDateTime(new Date(s.createdAt))}
          {s.call ? ` · call booked for ${formatDateTime(new Date(s.call))}` : " · no call booked yet"}
        </p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {s.answers.map((a) => (
          <div key={a.prompt}>
            <dt className="text-xs text-smoke">{a.prompt}</dt>
            <dd className="text-sm text-bone">{a.answer}</dd>
          </div>
        ))}
      </dl>
      {s.status === "new" ? <MarkSeenForm id={s.id} note={s.teamNote} /> : s.teamNote ? <p className="text-sm text-ash">Team note: {s.teamNote}</p> : null}
    </li>
  );

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Brand Doctor"
        title={
          <>
            A checkup, then <Accent>a call.</Accent>
          </>
        }
        description="Members answer these questions from Home in the app, then book a free call with the kick-off mentor (one every 30 days). Each checkup is also emailed to the team."
      />
      <Panel title={`New checkups (${fresh.length})`}>
        {fresh.length ? <ul className="space-y-4">{fresh.map(card)}</ul> : <EmptyState title="All caught up" body="New checkups from the app show here." />}
      </Panel>
      <Panel title="Questions">
        <BrandDoctorEditor intro={form.intro} questions={form.questions} />
      </Panel>
      {seen.length ? (
        <Panel title="Seen">
          <ul className="space-y-4">{seen.map(card)}</ul>
        </Panel>
      ) : null}
    </div>
  );
}
