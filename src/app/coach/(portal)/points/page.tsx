import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { PointsAdjustForm, PointsMemberSearch } from "../../../../components/coach/PointsForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { formatDateTime } from "../../../../lib/format";
import { DAILY_POINTS_CAP, earningRules, MAX_POINTS_SHARE, NAIRA_PER_STEP, POINTS_STEP } from "../../../../lib/points";
import { memberPoints } from "../../../../lib/points-admin";

export const metadata: Metadata = { title: "Points" };
export const dynamic = "force-dynamic";

export default async function PointsPage({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const { member: memberId } = await searchParams;
  const member = memberId ? await memberPoints(memberId) : null;

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Points"
        title={
          <>
            Growth points, <Accent>earned.</Accent>
          </>
        }
        description={`Members earn points for showing up and spend them on Library items and merch: ${POINTS_STEP} points take ₦${NAIRA_PER_STEP.toLocaleString()} off, up to ${MAX_POINTS_SHARE * 100}% of the price. Points never apply to event tickets and can't be cashed out.`}
      />

      <Panel title="How members earn">
        <ul className="divide-y divide-white/5">
          {earningRules().map((rule) => (
            <li key={rule.reason} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="text-ash">{rule.label}</span>
              <span className="text-bone">{rule.points} pts</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-smoke">
          Each action pays once. Streak bonuses come at 7, 14, 21… days (30, 60… earn the bigger one). Nobody earns more than {DAILY_POINTS_CAP}{" "}
          points in a day.
        </p>
      </Panel>

      <Panel title="A member's points">
        <PointsMemberSearch />
        {memberId && !member && <p className="mt-4 text-sm text-ash">That member wasn’t found.</p>}
        {member && (
          <div className="mt-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-bone">{member.name}</p>
                <p className="text-sm text-smoke">{member.email}</p>
              </div>
              <p className="text-right">
                <span className="block font-display text-3xl text-gold">{member.balance.toLocaleString()}</span>
                <span className="text-xs text-smoke">
                  points · {member.earnedToday} of {member.dailyCap} earned today
                </span>
              </p>
            </div>
            <PointsAdjustForm userId={member.id} name={member.name} />
            {member.entries.length ? (
              <ul className="divide-y divide-white/5 rounded-2xl ring-1 ring-white/10">
                {member.entries.map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block text-bone">{entry.label}</span>
                      <span className="block text-xs text-smoke">
                        {formatDateTime(entry.createdAt)}
                        {entry.note ? ` · ${entry.note}` : ""}
                      </span>
                    </span>
                    <span className={entry.amount >= 0 ? "shrink-0 text-gold" : "shrink-0 text-ash"}>
                      {entry.amount > 0 ? "+" : ""}
                      {entry.amount.toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No points yet" body="Points this member earns or spends show here." />
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
