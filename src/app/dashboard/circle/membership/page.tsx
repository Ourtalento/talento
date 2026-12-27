import type { Metadata } from "next";
import { CircleHeading, CircleTabs, JoinCircle } from "../../../../components/circle/CircleChrome";
import { GoldLink, Panel, StatusPill } from "../../../../components/dashboard/client/ui";
import { getCircleContext } from "../../../../lib/circle-page";
import { daysUntil, formatDate } from "../../../../lib/format";
import { getOffer } from "../../../../lib/offers";

export const metadata: Metadata = { title: "Growth Circle membership" };

export default async function CircleMembershipPage() {
  const { access } = await getCircleContext("/dashboard/circle/membership");
  if (!access.hasAccess && !access.accessEndsAt) return <JoinCircle />;

  const offer = getOffer("growth_circle");
  const days = daysUntil(access.accessEndsAt);
  const ended = access.accessEndsAt && days !== null && days <= 0;

  return (
    <div className="space-y-8">
      <CircleHeading description="Your access, renewals and what's included." />
      <CircleTabs base="/dashboard/circle" active="membership" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title={
            <span className="flex items-center gap-3">
              Membership
              {access.hasAccess ? <StatusPill tone="green">Active</StatusPill> : <StatusPill tone="red">Ended</StatusPill>}
            </span>
          }
        >
          <dl className="space-y-4">
            <div>
              <dt className="text-sm text-smoke">Access</dt>
              <dd className="mt-1 text-bone">
                {access.kind === "programme"
                  ? "Included while your Brand Build runs. Your 3 free months start when it's complete."
                  : access.kind === "community"
                    ? "Included with your community membership."
                    : access.kind === "team"
                      ? "Team access."
                      : access.accessEndsAt
                        ? `${ended ? "Ended" : "Runs until"} ${formatDate(access.accessEndsAt)}${!ended && days !== null ? ` (${days} day${days === 1 ? "" : "s"} left)` : ""}`
                        : "No membership yet."}
              </dd>
            </div>
            <div className="flex gap-8">
              <div>
                <dt className="text-sm text-smoke">Paid months</dt>
                <dd className="mt-1 font-display text-2xl text-bone">{access.paidMonths}</dd>
              </div>
              <div>
                <dt className="text-sm text-smoke">Free months</dt>
                <dd className="mt-1 font-display text-2xl text-bone">{access.complimentaryMonths}</dd>
              </div>
            </div>
          </dl>
          <div className="mt-8">
            <GoldLink href="/checkout?offer=growth_circle">
              {access.accessEndsAt ? `Add a month · ${offer.priceLabel}` : `Join · ${offer.priceLabel}/month`}
            </GoldLink>
            <p className="mt-3 text-xs text-smoke">Paying early adds a month to the end of your current access. Nothing renews automatically.</p>
          </div>
        </Panel>
        <Panel title="What's included">
          <ul className="space-y-3 text-bone/90">
            {offer.includes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-ash">Your membership works in the Ourtalento app too. Sign in there with this same account and everything is unlocked.</p>
        </Panel>
      </div>
    </div>
  );
}
