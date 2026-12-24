import type { Metadata } from "next";
import { Check, Lock } from "lucide-react";
import { Accent } from "../../../components/brand/primitives";
import { IntakeForm } from "../../../components/dashboard/client/forms";
import { BookButton, EmptyState, Panel, StatusPill } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { getClientDashboard } from "../../../lib/client-dashboard";
import { formatDate } from "../../../lib/format";
import {
  AUDIT_SESSION_MINUTES,
  BRAND_BUILD_PHASES,
  formatOfferMoney,
  getBrandBuildPhase,
  phaseLabel,
  phaseWeeks,
  weeksPerPhase,
  getInstalmentsNeededForWeek,
  isWeekLocked,
} from "../../../lib/offers";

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
            body="Start with a four-week Brand Sprint, or go straight to six weeks of Brand Build."
            action={{ label: "Join the next Brand Sprint", href: "/checkout?offer=audit" }}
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
              Brand Build
              <StatusPill>{STATUS[brandBuild.status] ?? brandBuild.status}</StatusPill>
              {brandBuild.founderTrack ? <StatusPill tone="muted">Founder track</StatusPill> : null}
            </span>
          }
          action={brandBuild.bookingUrl ? <BookButton href={brandBuild.bookingUrl} /> : null}
        >
          <ol className="grid gap-3 lg:grid-cols-3">
            {BRAND_BUILD_PHASES.map((phase) => {
              const { first: firstWeek, last: lastWeek } = phaseWeeks(phase.phase, brandBuild);
              const started = brandBuild.currentWeek > 0;
              const done = brandBuild.status === "completed" || (started && brandBuild.currentWeek > lastWeek);
              const current = brandBuild.status !== "completed" && started && getBrandBuildPhase(brandBuild.currentWeek, brandBuild) === phase.phase;
              const locked = isWeekLocked(brandBuild, firstWeek);
              const checkIns = new Set(
                data.checkIns
                  .filter((checkIn) => checkIn.engagementId === brandBuild.id && checkIn.week >= firstWeek && checkIn.week <= lastWeek)
                  .map((checkIn) => checkIn.week)
              ).size;
              return (
                <li
                  key={phase.phase}
                  className={`rounded-2xl p-5 ring-1 ${
                    current ? "bg-gradient-to-b from-gold/[0.14] to-ink-850 ring-gold/50" : done ? "bg-ink-850 ring-white/10" : "bg-ink-950 ring-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-[0.2em] text-gold">{phaseLabel(phase.phase, brandBuild)}</span>
                    {done ? (
                      <Check className="size-4 text-gold" />
                    ) : locked ? (
                      <Lock
                        className="size-4 text-smoke"
                        aria-label={`Unlocks after instalment ${getInstalmentsNeededForWeek(brandBuild, firstWeek)}`}
                      />
                    ) : null}
                  </div>
                  <h3 className={`mt-3 text-lg font-semibold ${done || current ? "text-bone" : "text-ash"}`}>{phase.title}</h3>
                  <p className="mt-1 text-sm text-ash">{phase.line}</p>
                  <ul className="mt-4 space-y-1.5 text-sm text-bone/80">
                    {phase.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-gold/70" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {current ? <StatusPill>Week {brandBuild.currentWeek}</StatusPill> : null}
                    {checkIns ? (
                      <StatusPill tone="green">
                        {checkIns} of {weeksPerPhase(brandBuild)} check-ins
                      </StatusPill>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <dl className="mt-8 grid gap-4 border-t border-white/10 pt-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-smoke">Paid</dt>
              <dd className="mt-1 text-bone">
                {formatOfferMoney(brandBuild.amountPaid, brandBuild.currency)} of{" "}
                {formatOfferMoney(brandBuild.totalPrice - brandBuild.creditApplied, brandBuild.currency)}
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
              {audit.name} <StatusPill>{STATUS[audit.status] ?? audit.status}</StatusPill>
            </span>
          }
          action={audit.status === "awaiting_booking" && audit.bookingUrl ? <BookButton href={audit.bookingUrl} /> : null}
        >
          <p className="text-ash">
            {audit.sprint
              ? audit.status === "completed"
                ? `Completed ${formatDate(audit.completedAt)}. Your Brand Sprint work is in the Brand Vault.`
                : audit.startedAt
                  ? "Your Brand Sprint cohort is under way: four weeks of guided brand development with your group."
                  : "You're in. We'll add you to the next Brand Sprint cohort and send your start date and joining details by email and WhatsApp."
              : audit.status === "completed"
                ? `Completed ${formatDate(audit.completedAt)}. Your audit report is in the Brand Vault.`
                : `A focused ${AUDIT_SESSION_MINUTES}-minute session: where your brand stands, what needs to change and how to change it.`}
          </p>
          {!brandBuild && audit.auditCredit?.available ? (
            <p className="mt-4 text-sm text-gold">
              {audit.sprint
                ? `You get ${formatOfferMoney(audit.auditCredit.amount, audit.currency)} off Brand Build. It comes off automatically at checkout.`
                : `Your audit fee counts toward Brand Build${audit.auditCredit.deadline ? ` until ${formatDate(audit.auditCredit.deadline)}` : ""}.`}
            </p>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}
