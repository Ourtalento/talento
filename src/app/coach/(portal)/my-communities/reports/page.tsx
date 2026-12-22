import type { Metadata } from "next";
import { Accent } from "../../../../../components/brand/primitives";
import { ReportActions } from "../../../../../components/coach/CommunityForms";
import { EmptyState, Panel } from "../../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../../components/portal/DashboardHeading";
import { managerReports } from "../../../../../lib/community-manager";
import { connectToDatabase } from "../../../../../lib/db";
import { formatDateTime } from "../../../../../lib/format";
import { requirePortalUser } from "../../../../../lib/staff";

export const metadata: Metadata = { title: "Reports" };

const REASONS: Record<string, string> = {
  spam: "Spam or scam",
  harassment: "Harassment or bullying",
  inappropriate: "Inappropriate content",
  fake: "Fake account",
  other: "Something else",
};

export default async function ManagerReportsPage() {
  const user = await requirePortalUser(["manager"]);
  await connectToDatabase();
  const reports = await managerReports(user);

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Reports"
        title={
          <>
            Keep it <Accent>kind.</Accent>
          </>
        }
        description="What members flagged in your communities, newest first. Reporters aren’t told the outcome."
      />
      <Panel title={`Open (${reports.length})`}>
        {reports.length ? (
          <ul className="space-y-4">
            {reports.map((r) => (
              <li key={r.id} className="grid gap-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10 lg:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-widest text-gold">
                    {r.community} · {REASONS[r.reason] ?? r.reason}
                  </p>
                  <p className="text-bone">{r.label}</p>
                  {r.quote && <p className="text-sm text-ash">“{r.quote}”</p>}
                  {r.details && <p className="text-sm text-ash">Reporter says: {r.details}</p>}
                  <p className="text-xs text-smoke">{formatDateTime(new Date(r.createdAt))}</p>
                </div>
                <ReportActions reportId={r.id} targetType={r.targetType} endpoint="/api/coach/manage/reports" />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing to look at" body="No open reports from your communities." />
        )}
      </Panel>
    </div>
  );
}
