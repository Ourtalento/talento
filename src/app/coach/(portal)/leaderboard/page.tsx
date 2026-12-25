import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import {
  getLeaderboard,
  LEADERBOARD_PERIODS,
  LEADERBOARD_SORTS,
  type LeaderboardPeriod,
  type LeaderboardSort,
} from "../../../../lib/leaderboard";

export const metadata: Metadata = { title: "Leaderboard" };
export const dynamic = "force-dynamic";

const PERIOD_LABELS: Record<LeaderboardPeriod, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days", all: "All time" };
const SORT_LABELS: Record<LeaderboardSort, string> = { overall: "Overall", score: "Growth score", points: "Points" };

function Pill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-full px-3.5 py-1.5 text-sm ring-1 ${active ? "bg-gold text-ink-950 ring-gold" : "text-ash ring-white/15 hover:text-bone hover:ring-white/30"}`}
    >
      {children}
    </Link>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
      <p className="font-display text-3xl text-bone">{value}</p>
      <p className="mt-1 text-sm text-ash">{label}</p>
    </div>
  );
}

const medal = (rank: number) => (rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : String(rank));

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ period?: string; by?: string }> }) {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  const query = await searchParams;
  const period = (LEADERBOARD_PERIODS as readonly string[]).includes(query.period ?? "") ? (query.period as LeaderboardPeriod) : "30d";
  const sort = (LEADERBOARD_SORTS as readonly string[]).includes(query.by ?? "") ? (query.by as LeaderboardSort) : "overall";
  const board = await getLeaderboard({ period, sort });
  const link = (next: { period?: string; by?: string }) => `/coach/leaderboard?period=${next.period ?? period}&by=${next.by ?? sort}`;

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Leaderboard"
        title={
          <>
            Who’s <Accent>leading.</Accent>
          </>
        }
        description="Members ranked by how they’re showing up. The overall score is 70% growth score (tasks finished in the last 28 days plus their streak, the same score the app shows) and 30% Growth points earned in the period, where the top earner counts as 100. Only the team sees this."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat value={String(board.counted)} label="Members ranked" />
        <Stat value={String(board.active)} label="Active in the period" />
        <Stat value={String(board.averageScore)} label="Average growth score" />
      </div>

      <div className="flex flex-wrap items-center gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-smoke">Rank by</span>
          {LEADERBOARD_SORTS.map((s) => (
            <Pill key={s} href={link({ by: s })} active={s === sort}>
              {SORT_LABELS[s]}
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-smoke">Points in</span>
          {LEADERBOARD_PERIODS.map((p) => (
            <Pill key={p} href={link({ period: p })} active={p === period}>
              {PERIOD_LABELS[p]}
            </Pill>
          ))}
        </div>
      </div>

      <Panel title={`${SORT_LABELS[sort]} · ${PERIOD_LABELS[period]}`}>
        {board.rows.length === 0 ? (
          <EmptyState title="Nobody to rank yet" body="Members appear here once they plan tasks or earn points." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-smoke">
                  <th className="py-2 pr-3 font-normal">#</th>
                  <th className="py-2 pr-3 font-normal">Member</th>
                  <th className="py-2 pr-3 text-right font-normal">Overall</th>
                  <th className="py-2 pr-3 text-right font-normal">Growth score</th>
                  <th className="py-2 pr-3 text-right font-normal">This week</th>
                  <th className="py-2 pr-3 text-right font-normal">Streak</th>
                  <th className="py-2 pr-3 text-right font-normal">Points ({PERIOD_LABELS[period].toLowerCase()})</th>
                  <th className="py-2 text-right font-normal">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {board.rows.map((r) => (
                  <tr key={r.id} className={r.rank <= 3 ? "bg-gold/5" : undefined}>
                    <td className="py-3 pr-3 text-bone">{medal(r.rank)}</td>
                    <td className="py-3 pr-3">
                      <Link href={`/coach/members/${r.id}`} className="block hover:text-gold">
                        <span className="block text-bone">{r.name}</span>
                        <span className="block text-xs text-smoke">{r.email}</span>
                      </Link>
                    </td>
                    <td className={`py-3 pr-3 text-right ${sort === "overall" ? "font-semibold text-gold" : "text-bone"}`}>{r.leaderScore}</td>
                    <td className={`py-3 pr-3 text-right ${sort === "score" ? "font-semibold text-gold" : "text-bone"}`}>{r.growthScore}</td>
                    <td className={`py-3 pr-3 text-right ${r.weeklyChange > 0 ? "text-emerald-300" : r.weeklyChange < 0 ? "text-red-300" : "text-smoke"}`}>
                      {r.weeklyChange > 0 ? `+${r.weeklyChange}` : r.weeklyChange}
                    </td>
                    <td className="py-3 pr-3 text-right text-ash">{r.streak ? `${r.streak} d` : "—"}</td>
                    <td className={`py-3 pr-3 text-right ${sort === "points" ? "font-semibold text-gold" : "text-bone"}`}>{r.points.toLocaleString()}</td>
                    <td className="py-3 text-right text-ash">{r.balance.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
