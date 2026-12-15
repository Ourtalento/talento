import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { ManualPaymentActions } from "../../../../components/coach/CoachForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { formatDate } from "../../../../lib/format";
import { asOfferCurrency, formatOfferMoney, getOffer, type OfferCode } from "../../../../lib/offers";
import { Order } from "../../../../models/Order";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Manual payments" };

type OrderRow = {
  _id: unknown;
  userId: unknown;
  offer: OfferCode;
  plan: string;
  instalmentNumber: number;
  amount: number;
  currency?: string | null;
  reference: string;
  status: string;
  createdAt: Date;
  paidAt?: Date | null;
};

function describe(order: OrderRow) {
  const name = getOffer(order.offer).name;
  if (order.offer !== "brand_build") return name;
  if (order.plan === "instalments") return `${name}, instalment ${order.instalmentNumber}`;
  return `${name}, paid in full`;
}

export default async function CoachPaymentsPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");

  const [pending, recent] = await Promise.all([
    Order.find({ method: "manual", status: "pending" }).sort({ createdAt: -1 }).limit(100).lean<OrderRow[]>(),
    Order.find({ method: "manual", status: "paid" }).sort({ paidAt: -1 }).limit(10).lean<OrderRow[]>(),
  ]);
  const users = await User.find(
    { _id: { $in: [...pending, ...recent].map((order) => order.userId) } },
    { firstName: 1, lastName: 1, email: 1, phone: 1 }
  ).lean<{ _id: unknown; firstName: string; lastName: string; email: string; phone?: string }[]>();
  const byId = new Map(users.map((user) => [String(user._id), user]));

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Manual payments"
        title={
          <>
            Confirm the <Accent>transfers.</Accent>
          </>
        }
        description="Clients who chose “Pay manually” appear here. Confirm once the money is in your account: they get their receipt, booking link and dashboard setup link straight away."
      />

      <Panel title={`Waiting for confirmation (${pending.length})`}>
        {pending.length ? (
          <ul className="space-y-3">
            {pending.map((order) => {
              const client = byId.get(String(order.userId));
              return (
                <li key={String(order._id)} className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
                  <div className="min-w-0 flex-1">
                    <p className="text-bone">
                      {client ? `${client.firstName} ${client.lastName}` : "Unknown client"} ·{" "}
                      <span className="font-display">{formatOfferMoney(order.amount, asOfferCurrency(order.currency))}</span>
                    </p>
                    <p className="text-sm text-ash">{describe(order)}</p>
                    <p className="mt-1 text-xs text-smoke">
                      {client?.email} {client?.phone ? `· ${client.phone}` : ""} · {order.reference} · requested{" "}
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <ManualPaymentActions orderId={String(order._id)} amount={formatOfferMoney(order.amount, asOfferCurrency(order.currency))} />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Nothing waiting" body="New manual payment requests will show up here, and the team inbox gets an email." />
        )}
      </Panel>

      {recent.length ? (
        <Panel title="Recently confirmed">
          <ul className="divide-y divide-white/10">
            {recent.map((order) => {
              const client = byId.get(String(order.userId));
              return (
                <li key={String(order._id)} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <span className="text-bone">
                    {client ? `${client.firstName} ${client.lastName}` : "Unknown client"} · {describe(order)}
                  </span>
                  <span className="text-ash">
                    {formatOfferMoney(order.amount, asOfferCurrency(order.currency))} · {order.paidAt ? formatDate(order.paidAt) : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
