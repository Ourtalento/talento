import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Accent } from "../../../components/brand/primitives";
import { StatusPill } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { loadPipeline } from "../../../lib/coach-dashboard";
import { requireCoach } from "../../../lib/coaching";
import { formatDateTime } from "../../../lib/format";
import { formatOfferMoney } from "../../../lib/offers";

function revenueLabel(revenue: { NGN: number; USD: number }) {
  const naira = formatOfferMoney(revenue.NGN, "NGN");
  return revenue.USD > 0 ? `${naira} · ${formatOfferMoney(revenue.USD, "USD")}` : naira;
}

export default async function CoachPipelinePage() {
  const coach = await requireCoach();
  const { columns, metrics } = await loadPipeline(coach);

  const stats = [
    { label: "Revenue this month", value: revenueLabel(metrics.revenueThisMonth) },
    { label: "Revenue all time", value: revenueLabel(metrics.revenueAllTime) },
    { label: "Active clients", value: String(metrics.activeClients) },
    { label: "Audit → Brand Build", value: `${metrics.auditConversion}%` },
    { label: "Check-ins to answer", value: String(metrics.checkInsToAnswer) },
  ];

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow={`Hello, ${coach.firstName}`}
        title={
          <>
            Your client <Accent>pipeline.</Accent>
          </>
        }
        description="Every paid Audit and Brand Build, from booking to done."
      />

      {metrics.creditConflicts ? (
        <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-200 ring-1 ring-red-500/30">
          {metrics.creditConflicts} payment{metrics.creditConflicts > 1 ? "s" : ""} used an audit credit that had already
          been redeemed. Check the client&apos;s payments and settle the difference.
        </p>
      ) : null}

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-ink-900 p-5 ring-1 ring-white/10">
            <dt className="text-sm text-ash">{stat.label}</dt>
            <dd className="mt-2 font-display text-2xl text-bone">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
        {columns.map((column) => (
          <section key={column.status} className="rounded-[1.75rem] bg-ink-900/60 p-4 ring-1 ring-white/10">
            <h2 className="flex items-center justify-between px-2 pb-4 pt-1 text-sm text-ash">
              <span className="uppercase tracking-[0.15em]">{column.label}</span>
              <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-bone">{column.cards.length}</span>
            </h2>
            <ul className="space-y-3">
              {column.cards.map((card) => (
                <li key={card.id}>
                  <Link
                    href={`/coach/clients/${card.id}`}
                    className="block rounded-2xl bg-ink-850 p-4 ring-1 ring-white/10 transition hover:ring-gold/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-bone">{card.clientName}</span>
                        <span className="block truncate text-xs text-ash">
                          {card.offerName}
                          {card.offer === "brand_build" && card.currentWeek ? ` · Week ${card.currentWeek}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-smoke">{card.coachName}</span>
                    </div>
                    {card.nextSession ? (
                      <p className="mt-3 flex items-center gap-2 text-xs text-ash">
                        <CalendarClock className="size-3.5 text-gold" /> {formatDateTime(card.nextSession)}
                      </p>
                    ) : null}
                    {card.flags.length ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {card.flags.map((flag) => (
                          <StatusPill key={flag.label} tone={flag.tone}>
                            {flag.label}
                          </StatusPill>
                        ))}
                      </div>
                    ) : null}
                  </Link>
                </li>
              ))}
              {!column.cards.length ? <li className="px-2 pb-2 text-sm text-smoke">Nobody here.</li> : null}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
