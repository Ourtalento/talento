import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { WeeklyBars } from "../../../../components/coach/WeeklyBars";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { getAnalytics } from "../../../../lib/analytics";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

const ngn = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const usd = (n: number) => `$${Math.round(n).toLocaleString()}`;

function Stat({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
      <p className="font-display text-3xl text-bone">{value}</p>
      <p className="mt-1 text-sm text-ash">{label}</p>
      {hint && <p className="mt-1 text-xs text-smoke">{hint}</p>}
    </div>
  );
}

export default async function AnalyticsPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const a = await getAnalytics();
  const pct = (n: number) => (a.members ? `${Math.round((n / a.members) * 100)}% of members` : undefined);
  const showUsd = a.revenue.totalUsd > 0;

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Analytics"
        title={
          <>
            How members are <Accent>showing up.</Accent>
          </>
        }
        description="Active means the member used the app or ticked a task in that time. Money and points cover the last 30 days."
      />

      <Panel title="Members">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat value={a.members.toLocaleString()} label="Members" />
          <Stat value={a.active7.toLocaleString()} label="Active in the last 7 days" hint={pct(a.active7)} />
          <Stat value={a.active30.toLocaleString()} label="Active in the last 30 days" hint={pct(a.active30)} />
          <Stat value={a.paying.toLocaleString()} label="Paying (Growth Circle access)" hint={pct(a.paying)} />
          <Stat value={a.streaks.week.toLocaleString()} label="On a 7+ day streak" />
          <Stat value={a.streaks.month.toLocaleString()} label="On a 30+ day streak" />
        </div>
      </Panel>

      <Panel title="Showing up, week by week">
        <div className="grid gap-8 lg:grid-cols-2">
          <WeeklyBars title="Tasks completed" unit="tasks" data={a.tasks} />
          <WeeklyBars title="Proofs approved" unit="proofs" data={a.proofs} />
        </div>
      </Panel>

      <Panel title={`Money in, last 30 days (${a.revenue.orders} paid orders)`}>
        {a.revenue.rows.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-smoke">
                <th className="py-2 font-normal">What</th>
                <th className="py-2 text-right font-normal">Orders</th>
                <th className="py-2 text-right font-normal">Naira</th>
                {showUsd && <th className="py-2 text-right font-normal">Dollars</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {a.revenue.rows.map((r) => (
                <tr key={r.label}>
                  <td className="py-2.5 text-ash">{r.label}</td>
                  <td className="py-2.5 text-right text-bone">{r.orders}</td>
                  <td className="py-2.5 text-right text-bone">{ngn(r.NGN)}</td>
                  {showUsd && <td className="py-2.5 text-right text-bone">{usd(r.USD)}</td>}
                </tr>
              ))}
              <tr>
                <td className="py-2.5 text-bone">Total</td>
                <td />
                <td className="py-2.5 text-right text-gold">{ngn(a.revenue.totalNgn)}</td>
                {showUsd && <td className="py-2.5 text-right text-gold">{usd(a.revenue.totalUsd)}</td>}
              </tr>
            </tbody>
          </table>
        ) : (
          <EmptyState title="No payments yet" body="Paid orders from the last 30 days show here." />
        )}
      </Panel>

      <Panel title="Points, last 30 days">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat value={a.points.earned.toLocaleString()} label="Earned by members" />
          <Stat value={a.points.spent.toLocaleString()} label="Spent at checkout" hint={`${ngn((a.points.spent / 100) * 500)} off`} />
          <Stat value={a.points.adjusted.toLocaleString()} label="Changed by the team" />
          <Stat
            value={a.points.outstanding.toLocaleString()}
            label="Held by members now"
            hint={`Up to ${ngn(Math.floor(a.points.outstanding / 100) * 500)} in discounts`}
          />
        </div>
      </Panel>
    </div>
  );
}
