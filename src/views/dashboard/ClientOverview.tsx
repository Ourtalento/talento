import Link from "next/link";
import { AlertCircle, ArrowUpRight, ClipboardCheck, CreditCard, FileText, CalendarPlus } from "lucide-react";
import { DashboardHeading } from "../../components/portal/DashboardHeading";
import {
  BookButton,
  DeliverableCard,
  EmptyState,
  GhostLink,
  GoldLink,
  Panel,
  PathTracker,
  PillarBars,
  SessionList,
} from "../../components/dashboard/client/ui";
import { Accent } from "../../components/brand/primitives";
import type { ClientDashboard } from "../../lib/client-dashboard";
import { getCheckInWeek } from "../../lib/coaching";
import { daysUntil, formatDate } from "../../lib/format";
import { BRAND_BUILD_TOTAL_WEEKS, NAIRA, formatOfferMoney, getBrandBuildMonth, getNextInstalmentNumber, getOffer } from "../../lib/offers";

type ActionItem = { icon: React.ElementType; title: string; body: string; href: string; cta: string; external?: boolean };

export default function ClientOverview({ data }: { data: ClientDashboard }) {
  const { audit, brandBuild } = data;

  if (!audit && !brandBuild) {
    const pending = data.user.pendingOffer;
    return (
      <div className="space-y-10">
        <DashboardHeading
          eyebrow={`Welcome, ${data.user.firstName}`}
          title={
            <>
              Your greatness starts with <Accent>clarity.</Accent>
            </>
          }
          description="Book your Brand Audit for clear direction on your next 3 steps."
        />
        <Panel>
          <EmptyState
            title={pending?.offer === "brand_build" ? "Finish starting Brand Build" : "Book your Brand Audit"}
            body="Pay securely, pick a time with Precious, and your programme will appear here."
            action={{
              label: pending?.offer === "brand_build" ? "Continue to checkout" : "Book your Brand Audit",
              href: `/checkout?offer=${pending?.offer ?? "audit"}&plan=${pending?.plan ?? "full"}`,
            }}
          />
        </Panel>
      </div>
    );
  }

  const active = brandBuild ?? audit!;
  const nextSession = data.upcomingSessions[0] ?? null;

  const steps = [
    {
      name: "Brand Audit",
      detail: audit
        ? audit.status === "completed"
          ? "Done. Your next 3 steps are in the vault."
          : nextSession && nextSession.engagementId === audit.id
            ? `Session on ${formatDate(nextSession.startsAt)}`
            : "Paid. Book your session."
        : brandBuild
          ? "Skipped, straight to Brand Build."
          : "Start here.",
      state: (audit?.status === "completed" || brandBuild ? "done" : "current") as "done" | "current",
    },
    {
      name: "Brand Build",
      detail: brandBuild
        ? brandBuild.status === "completed"
          ? "Complete. Your brand is built."
          : brandBuild.currentWeek
            ? `Month ${getBrandBuildMonth(brandBuild.currentWeek)} · week ${brandBuild.currentWeek} of ${BRAND_BUILD_TOTAL_WEEKS}`
            : "Paid. Book your first session."
        : "Three months to build a brand that stands out.",
      state: (brandBuild ? (brandBuild.status === "completed" ? "done" : "current") : "next") as "done" | "current" | "next",
    },
    {
      name: "Growth Circle",
      href: "/dashboard/circle",
      detail: brandBuild
        ? `You're in now, plus ${brandBuild.growthCircleMonthsIncluded} free months after Brand Build.`
        : `Stay great, with your people. ${NAIRA.format(getOffer("growth_circle").price)}/month.`,
      state: (brandBuild?.status === "completed" ? "current" : "next") as "current" | "next",
    },
  ];

  const actions: ActionItem[] = [];
  for (const engagement of [brandBuild, audit]) {
    if (!engagement || engagement.status === "completed") continue;
    if (!engagement.intakeSubmitted) {
      actions.push({
        icon: FileText,
        title: `Complete your ${engagement.offer === "audit" ? "audit" : "Brand Build"} intake`,
        body: "Five quick questions so Precious can prepare for your session.",
        href: "/dashboard/programme#intake",
        cta: "Answer now",
      });
    }
    if (engagement.status === "awaiting_booking" && engagement.bookingUrl) {
      actions.push({
        icon: CalendarPlus,
        title: "Book your session",
        body: `Pick a time for your ${engagement.name}.`,
        href: engagement.bookingUrl,
        cta: "Choose a time",
        external: true,
      });
    }
  }
  const nextInstalment = brandBuild ? getNextInstalmentNumber(brandBuild) : null;
  if (brandBuild && nextInstalment) {
    const days = daysUntil(brandBuild.nextInstalmentDueAt);
    actions.push({
      icon: CreditCard,
      title: `Instalment ${nextInstalment} of ${brandBuild.instalmentCount} ${days !== null && days < 0 ? "is overdue" : "due"}`,
      body: `${formatOfferMoney(brandBuild.instalmentAmount, brandBuild.currency)} by ${formatDate(brandBuild.nextInstalmentDueAt)}. Your programme continues once it's paid.`,
      href: "/checkout?offer=brand_build&plan=instalments",
      cta: "Pay now",
    });
  }
  if (brandBuild && ["booked", "in_progress"].includes(brandBuild.status) && brandBuild.currentWeek > 0) {
    const week = getCheckInWeek(brandBuild);
    if (!data.checkIns.some((checkIn) => checkIn.engagementId === brandBuild.id && checkIn.week === week)) {
      actions.push({
        icon: ClipboardCheck,
        title: `Week ${week} check-in`,
        body: "Two minutes. Your wins, what got in the way, and what's next.",
        href: "/dashboard/check-ins",
        cta: "Check in",
      });
    }
  }

  const credit = audit?.auditCredit;
  const creditDays = credit?.deadline ? daysUntil(credit.deadline) : null;

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow={`Welcome back, ${data.user.firstName}`}
        title={
          <>
            Greatness, <Accent>in progress.</Accent>
          </>
        }
        description={`You're on the ${active.name}. Here's what matters this week.`}
      />

      <PathTracker steps={steps} />

      {!brandBuild && credit?.available ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[1.75rem] bg-gradient-to-r from-gold/20 via-gold/10 to-transparent p-6 ring-1 ring-gold/40">
          <CalendarPlus className="size-6 text-gold" />
          <div className="flex-1">
            <p className="font-display text-lg text-bone">Your audit fee counts toward Brand Build.</p>
            <p className="text-sm text-ash">
              {creditDays !== null
                ? `${Math.max(creditDays, 0)} day${creditDays === 1 ? "" : "s"} left, until ${formatDate(credit.deadline)}.`
                : "The 14-day window starts after your first audit session."}
            </p>
          </div>
          <GoldLink href="/checkout?offer=brand_build">
            Start Brand Build <ArrowUpRight className="size-4" />
          </GoldLink>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Panel
            title="Next session"
            action={active.bookingUrl ? <BookButton href={active.bookingUrl} label={nextSession ? "Book another" : "Book a session"} /> : null}
          >
            <SessionList
              sessions={nextSession ? [nextSession] : []}
              empty={<p className="text-ash">No session booked yet. Pick a time that works for you.</p>}
            />
          </Panel>

          <Panel title="To do">
            {actions.length ? (
              <ul className="space-y-3">
                {actions.map((action) => (
                  <li key={action.title} className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950 p-4 ring-1 ring-white/10">
                    <span className="grid size-11 place-items-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/20">
                      <action.icon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-bone">{action.title}</span>
                      <span className="block text-sm text-ash">{action.body}</span>
                    </span>
                    <GhostLink href={action.href} external={action.external}>
                      {action.cta}
                    </GhostLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-3 text-ash">
                <AlertCircle className="size-4 text-gold" /> You&apos;re all caught up. Keep showing up.
              </p>
            )}
          </Panel>
        </div>

        <Panel title="Your four pillars">
          <PillarBars progress={data.pillars} />
          <p className="mt-6 text-sm text-smoke">
            Pillars fill up as your coach delivers your work and you check in each week.
          </p>
        </Panel>
      </div>

      <Panel
        title="Latest in your Brand Vault"
        action={
          <Link href="/dashboard/vault" className="text-sm text-gold hover:underline">
            View all
          </Link>
        }
      >
        {data.deliverables.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.deliverables.slice(0, 3).map((deliverable) => (
              <DeliverableCard key={deliverable.id} deliverable={deliverable} />
            ))}
          </div>
        ) : (
          <p className="text-ash">Your audit report, positioning and plans will appear here as Precious delivers them.</p>
        )}
      </Panel>
    </div>
  );
}
