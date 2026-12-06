import type { Metadata } from "next";
import { Check, Lock } from "lucide-react";
import { Accent } from "../../../components/brand/primitives";
import { IntakeForm } from "../../../components/dashboard/client/forms";
import { BookButton, EmptyState, Panel, StatusPill } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { getClientDashboard } from "../../../lib/client-dashboard";
import { formatDate } from "../../../lib/format";
import { BRAND_BUILD_WEEKS, NAIRA } from "../../../lib/offers";

export const metadata: Metadata = { title: "Programme" };

const STATUS: Record<string, string> = {
  awaiting_booking: "Ready to book",
  booked: "Session booked",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default async function ProgrammePage() {
  const data = await getClientDashboard();
  const { audit, brandBuild } = data;
  const needsIntake = [brandBuild, audit].find(
    (engagement) => engagement && !engagement.intakeSubmitted && engagement.status !== "completed"
  );

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Programme"
        title={
          <>
            Your path to <Accent>greatness.</Accent>
          </>
        }
        description="Where you are, what's next, and what you've unlocked."
      />

      {!audit && !brandBuild ? (
        <Panel>
          <EmptyState
            title="No programme yet"
            body="Start with a Brand Clarity Audit, or go straight to six weeks of Brand Build Coaching."
            action={{ label: "Book your audit", href: "/checkout?offer=audit" }}
          />
        </Panel>
      ) : null}

      {needsIntake ? (
        <Panel title="Before your first session" className="scroll-mt-8" >
          <div id="intake" className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
            <p className="text-ash">
              Five quick questions help Precious prepare, so your session goes straight to the
              work that matters.
            </p>
            <IntakeForm engagementId={needsIntake.id} />
          </div>
        </Panel>
      ) : null}

      {brandBuild ? (
        <Panel
          title={
            <span className="flex flex-wrap items-center gap-3">
              Brand Build Coaching
              <StatusPill>{STATUS[brandBuild.status] ?? brandBuild.status}</StatusPill>
              {brandBuild.founderTrack ? <StatusPill tone="muted">Founder track</StatusPill> : null}
            </span>
          }
          action={brandBuild.bookingUrl ? <BookButton href={brandBuild.bookingUrl} /> : null}
        >
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {BRAND_BUILD_WEEKS.map((week) => {
              const done = brandBuild.status === "completed" || week.week < brandBuild.currentWeek;
              const current = brandBuild.status !== "completed" && week.week === brandBuild.currentWeek;
              const locked = brandBuild.plan === "instalments" && brandBuild.instalmentsPaid < 2 && week.week >= 4;
              const checkedIn = data.checkIns.some((checkIn) => checkIn.engagementId === brandBuild.id && checkIn.week === week.week);
              return (
                <li
                  key={week.week}
                  className={`rounded-2xl p-5 ring-1 ${
                    current ? "bg-gradient-to-b from-gold/[0.14] to-ink-850 ring-gold/50" : done ? "bg-ink-850 ring-white/10" : "bg-ink-950 ring-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-[0.2em] text-gold">Week {week.week}</span>
                    {done ? (
                      <Check className="size-4 text-gold" />
                    ) : locked ? (
                      <Lock className="size-4 text-smoke" aria-label="Unlocks after instalment 2" />
                    ) : null}
                  </div>
                  <h3 className={`mt-3 text-lg font-semibold ${done || current ? "text-bone" : "text-ash"}`}>{week.title}</h3>
                  <p className="mt-1 text-sm text-ash">{week.outcome}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {week.founder && brandBuild.founderTrack ? <StatusPill tone="muted">Founder focus</StatusPill> : null}
                    {checkedIn ? <StatusPill tone="green">Checked in</StatusPill> : null}
                    {current ? <StatusPill>This week</StatusPill> : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <dl className="mt-8 grid gap-4 border-t border-white/10 pt-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-smoke">Paid</dt>
              <dd className="mt-1 text-bone">
                {NAIRA.format(brandBuild.amountPaid)} of {NAIRA.format(brandBuild.totalPrice - brandBuild.creditApplied)}
              </dd>
            </div>
            <div>
              <dt className="text-smoke">Started</dt>
              <dd className="mt-1 text-bone">{brandBuild.startedAt ? formatDate(brandBuild.startedAt) : "After your first session"}</dd>
            </div>
            <div>
              <dt className="text-smoke">Growth Circle</dt>
              <dd className="mt-1 text-bone">{brandBuild.growthCircleMonthsIncluded} months included</dd>
            </div>
          </dl>
        </Panel>
      ) : null}

      {audit ? (
        <Panel
          title={
            <span className="flex flex-wrap items-center gap-3">
              Brand Clarity Audit <StatusPill>{STATUS[audit.status] ?? audit.status}</StatusPill>
            </span>
          }
          action={audit.status === "awaiting_booking" && audit.bookingUrl ? <BookButton href={audit.bookingUrl} /> : null}
        >
          <p className="text-ash">
            {audit.status === "completed"
              ? `Completed ${formatDate(audit.completedAt)}. Your audit report is in the Brand Vault.`
              : "Two 60-minute sessions with Precious over two weeks, and clear direction on your next 3 steps."}
          </p>
          {!brandBuild && audit.auditCredit?.available ? (
            <p className="mt-4 text-sm text-gold">
              Your ₦25,000 counts toward Brand Build
              {audit.auditCredit.deadline ? ` until ${formatDate(audit.auditCredit.deadline)}` : ""}.
            </p>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}
