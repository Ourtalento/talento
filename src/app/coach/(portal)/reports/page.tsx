import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { ReportActions } from "../../../../components/coach/CommunityForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { describeReportTargets } from "../../../../lib/community-admin";
import { formatDateTime } from "../../../../lib/format";
import { Report } from "../../../../models/Report";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Reports" };

const REASONS: Record<string, string> = {
  spam: "Spam or scam",
  harassment: "Harassment or bullying",
  inappropriate: "Inappropriate content",
  fake: "Fake account",
  other: "Something else",
};
const TARGETS: Record<string, string> = { person: "Person", community: "Community", message: "Message" };

type ReportRow = {
  _id: unknown;
  reporterId: unknown;
  targetType: string;
  targetId: string;
  reason: string;
  details?: string;
  status: string;
  resolution?: string;
  createdAt: Date;
  resolvedAt?: Date | null;
};

export default async function ReportsPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");

  const [open, recent] = await Promise.all([
    Report.find({ status: "open" }).sort({ createdAt: 1 }).limit(100).lean<ReportRow[]>(),
    Report.find({ status: { $ne: "open" } }).sort({ resolvedAt: -1 }).limit(20).lean<ReportRow[]>(),
  ]);
  const describe = await describeReportTargets([...open, ...recent]);
  const reporters = await User.find({ _id: { $in: open.map((r) => r.reporterId) } }, { firstName: 1, lastName: 1 }).lean<
    { _id: unknown; firstName: string; lastName: string }[]
  >();
  const reporterName = new Map(reporters.map((r) => [String(r._id), `${r.firstName} ${r.lastName}`]));

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Reports"
        title={
          <>
            Keep it <Accent>kind.</Accent>
          </>
        }
        description="What members flagged in the app, oldest first. Remove a message, take someone out of their community, or dismiss. Reporters aren’t told the outcome."
      />
      <Panel title={`Open (${open.length})`}>
        {open.length ? (
          <ul className="space-y-4">
            {open.map((r) => {
              const target = describe(r);
              return (
                <li key={String(r._id)} className="grid gap-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10 lg:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-widest text-gold">
                      {TARGETS[r.targetType]} · {REASONS[r.reason] ?? r.reason}
                    </p>
                    <p className="text-bone">{target.label}</p>
                    {target.quote && <p className="text-sm text-ash">“{target.quote}”</p>}
                    {r.details && <p className="text-sm text-ash">Reporter says: {r.details}</p>}
                    <p className="text-xs text-smoke">
                      From {reporterName.get(String(r.reporterId)) ?? "a member"} · {formatDateTime(r.createdAt)}
                    </p>
                  </div>
                  <ReportActions reportId={String(r._id)} targetType={r.targetType} />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Nothing to look at" body="New reports from the app show up here." />
        )}
      </Panel>
      {recent.length > 0 && (
        <Panel title="Recently handled">
          <ul className="space-y-2 text-sm">
            {recent.map((r) => (
              <li key={String(r._id)} className="flex flex-wrap justify-between gap-2 text-ash">
                <span className="text-bone">
                  {describe(r).label} · {REASONS[r.reason] ?? r.reason}
                </span>
                <span>
                  {r.status === "dismissed" ? "Dismissed" : r.resolution || "Handled"} · {formatDateTime(r.resolvedAt ?? r.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
