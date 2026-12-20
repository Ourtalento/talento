import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { AnnouncementComposer, ResumeBroadcast } from "../../../../components/coach/AnnouncementForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { listBroadcasts } from "../../../../lib/broadcasts";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { formatDateTime } from "../../../../lib/format";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

const AUDIENCE_LABELS: Record<string, string> = {
  all: "Everyone",
  paid: "Paying members",
  unpaid: "Non-paying members",
  users: "Chosen people",
  emails: "Email addresses",
};

export default async function AnnouncementsPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const broadcasts = await listBroadcasts();

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Announcements"
        title={
          <>
            Say it to <Accent>everyone.</Accent>
          </>
        }
        description="Send a message by push, email or both. Push also lands in each person's in-app inbox. People who turned announcements off are skipped, and every email carries an unsubscribe link."
      />
      <Panel title="New announcement">
        <AnnouncementComposer />
      </Panel>
      <Panel title={`Sent (${broadcasts.length})`}>
        {broadcasts.length ? (
          <ul className="space-y-3">
            {broadcasts.map((b) => (
              <li key={b.id} className="space-y-2 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-bone">{b.title}</p>
                    <p className="text-sm text-ash">
                      {formatDateTime(b.createdAt)}
                      {b.sentBy ? ` · ${b.sentBy}` : ""} · {AUDIENCE_LABELS[b.audience]} ·{" "}
                      {[b.channels.push && "Push", b.channels.email && "Email"].filter(Boolean).join(" and ")}
                    </p>
                  </div>
                  {b.status === "sending" ? <ResumeBroadcast id={b.id} /> : <span className="text-xs text-smoke">Done</span>}
                </div>
                <p className="line-clamp-2 text-sm text-ash">{b.message}</p>
                <p className="text-sm text-smoke">
                  {b.recipients.toLocaleString()} people
                  {b.channels.push ? ` · ${b.inboxed} in the inbox · ${b.pushed} phones reached` : ""}
                  {b.channels.email ? ` · ${b.emailed} emailed` : ""}
                  {b.optedOutPush ? ` · ${b.optedOutPush} push off` : ""}
                  {b.optedOutEmail ? ` · ${b.optedOutEmail} unsubscribed` : ""}
                  {b.failed ? ` · ${b.failed} failed` : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing sent yet" body="Announcements you send show here, with how many people each one reached." />
        )}
      </Panel>
    </div>
  );
}
