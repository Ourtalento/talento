import type { Metadata } from "next";
import { Accent } from "../../../components/brand/primitives";
import { EmptyState, GoldLink, Panel } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { getClientDashboard } from "../../../lib/client-dashboard";
import { formatDate } from "../../../lib/format";
import { asOfferCurrency, formatOfferMoney, getNextInstalmentNumber, getOffer } from "../../../lib/offers";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage() {
  const data = await getClientDashboard();
  const brandBuild = data.brandBuild;
  const nextInstalment = brandBuild ? getNextInstalmentNumber(brandBuild) : null;

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Billing"
        title={
          <>
            Payments and <Accent>receipts.</Accent>
          </>
        }
        description="Every payment you've made to Ourtalento. Paystack also emails a receipt for each one."
      />

      {brandBuild && nextInstalment ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[1.75rem] bg-gradient-to-r from-gold/20 via-gold/10 to-transparent p-6 ring-1 ring-gold/40">
          <div className="flex-1">
            <p className="font-display text-lg text-bone">
              Brand Build, instalment {nextInstalment} of {brandBuild.instalmentCount}
            </p>
            <p className="text-sm text-ash">
              {formatOfferMoney(brandBuild.instalmentAmount, brandBuild.currency)} due by {formatDate(brandBuild.nextInstalmentDueAt)}
            </p>
          </div>
          <GoldLink href="/checkout?offer=brand_build&plan=instalments">Pay instalment {nextInstalment}</GoldLink>
        </div>
      ) : null}

      <Panel title="Payment history">
        {data.orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-smoke">
                <tr className="border-b border-white/10">
                  <th className="pb-3 font-normal">Date</th>
                  <th className="pb-3 font-normal">For</th>
                  <th className="pb-3 font-normal">Reference</th>
                  <th className="pb-3 text-right font-normal">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map((order) => (
                  <tr key={order.id} className="border-b border-white/5 last:border-0">
                    <td className="py-4 text-ash">{formatDate(order.paidAt)}</td>
                    <td className="py-4 text-bone">
                      {order.name || getOffer(order.offer as "audit" | "brand_build").name}
                      {order.plan === "instalments" ? ` · instalment ${order.instalmentNumber}` : ""}
                      {order.creditApplied ? <span className="block text-xs text-gold">{formatOfferMoney(order.creditApplied, asOfferCurrency(order.currency))} credit applied</span> : null}
                    </td>
                    <td className="py-4 font-mono text-xs text-smoke">{order.reference}</td>
                    <td className="py-4 text-right text-bone">{formatOfferMoney(order.amount, asOfferCurrency(order.currency))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No payments yet" body="Your payments will be listed here." />
        )}
      </Panel>
    </div>
  );
}
