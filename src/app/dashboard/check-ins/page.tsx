import type { Metadata } from "next";
import { MessageSquareQuote } from "lucide-react";
import { Accent } from "../../../components/brand/primitives";
import { CheckInForm } from "../../../components/dashboard/client/forms";
import { EmptyState, Panel, StatusPill } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { getClientDashboard } from "../../../lib/client-dashboard";
import { getCheckInWeek } from "../../../lib/coaching";
import { formatDate } from "../../../lib/format";

export const metadata: Metadata = { title: "Check-ins" };

export default async function CheckInsPage() {
  const data = await getClientDashboard();
  const brandBuild = data.brandBuild;
  const open = brandBuild && ["booked", "in_progress"].includes(brandBuild.status);
  const week = brandBuild ? getCheckInWeek(brandBuild) : 1;
  const thisWeek = data.checkIns.find((checkIn) => checkIn.engagementId === brandBuild?.id && checkIn.week === week);
  const history = [...data.checkIns].sort((a, b) => b.week - a.week);

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Accountability"
        title={
          <>
            Show up. <Accent>Every week.</Accent>
          </>
        }
        description="Two minutes a week: your wins, what got in the way, and what's next. Precious replies to every one."
      />

      {!brandBuild ? (
        <Panel>
          <EmptyState
            title="Check-ins come with Brand Build"
            body="Weekly accountability runs through all three months of Brand Build."
            action={{ label: "See Brand Build", href: "/brand-build" }}
          />
        </Panel>
      ) : open && !thisWeek?.coachReply ? (
        <Panel title={thisWeek ? `Update your week ${week} check-in` : `This week's check-in`}>
          <CheckInForm engagementId={brandBuild.id} week={week} />
        </Panel>
      ) : null}

      {history.length ? (
        <div className="space-y-4">
          {history.map((checkIn) => (
            <Panel
              key={checkIn.id}
              title={
                <span className="flex flex-wrap items-center gap-3">
                  Week {checkIn.week}
                  <StatusPill tone="muted">Confidence {checkIn.confidence}/5</StatusPill>
                  {checkIn.coachReply ? <StatusPill tone="green">Replied</StatusPill> : <StatusPill>Awaiting reply</StatusPill>}
                </span>
              }
            >
              <dl className="grid gap-5 text-sm md:grid-cols-3">
                <div>
                  <dt className="text-smoke">Wins</dt>
                  <dd className="mt-1 whitespace-pre-line text-bone/90">{checkIn.wins}</dd>
                </div>
                <div>
                  <dt className="text-smoke">Got in the way</dt>
                  <dd className="mt-1 whitespace-pre-line text-bone/90">{checkIn.blockers || "Nothing"}</dd>
                </div>
                <div>
                  <dt className="text-smoke">Next steps</dt>
                  <dd className="mt-1 whitespace-pre-line text-bone/90">{checkIn.nextSteps}</dd>
                </div>
              </dl>
              {checkIn.coachReply ? (
                <div className="mt-6 flex gap-4 rounded-2xl bg-gold/10 p-5 ring-1 ring-gold/25">
                  <MessageSquareQuote className="size-5 shrink-0 text-gold" />
                  <div>
                    <p className="whitespace-pre-line text-bone">{checkIn.coachReply}</p>
                    <p className="mt-2 text-xs text-smoke">Precious · {formatDate(checkIn.repliedAt)}</p>
                  </div>
                </div>
              ) : null}
            </Panel>
          ))}
        </div>
      ) : null}
    </div>
  );
}
