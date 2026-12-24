import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Accent } from "../../../../components/brand/primitives";
import { FulfilmentActions, ProductForm, PromoForm, PromoToggle, RefundButton } from "../../../../components/coach/CatalogueForms";
import { EmptyState, Panel } from "../../../../components/dashboard/client/ui";
import { ReviewsButton } from "../../../../components/admin/ReviewsButton";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { releaseExpiredHolds } from "../../../../lib/catalogue/checkout";
import { naira } from "../../../../lib/catalogue/common";
import { ratingSummary } from "../../../../lib/catalogue/reviews";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { formatDateTime } from "../../../../lib/format";
import { Order } from "../../../../models/Order";
import { Product } from "../../../../models/Product";
import { PromoCode } from "../../../../models/PromoCode";
import { User } from "../../../../models/User";

export const metadata: Metadata = { title: "Store and orders" };

const STEP: Record<string, string> = { paid: "To pack", packed: "Packed", shipped: "Shipped", delivered: "Delivered" };

type OrderRow = {
  _id: unknown;
  userId: unknown;
  reference: string;
  amount: number;
  status: string;
  discount?: number;
  promoCode?: string;
  items: { type: string; name: string; variant: string; qty: number; unitPrice: number }[];
  delivery?: { name?: string; phone?: string; address?: string; area?: string; note?: string };
  fulfilment?: { status?: string | null; trackingNote?: string };
  paidAt?: Date | null;
  refundedAt?: Date | null;
};

export default async function StoreAdminPage() {
  const coach = await requireCoach();
  if (!isLeadOrAdmin(coach)) redirect("/coach");
  await releaseExpiredHolds().catch((error) => console.error("Hold release failed", error));

  const [products, promos, toFulfil, recent] = await Promise.all([
    Product.find().sort({ position: 1, createdAt: -1 }).lean<
      { _id: unknown; slug: string; name: string; category: string; description?: string; photos?: string[]; badge?: string; published: boolean; variants: { size?: string; colour?: string; colourHex?: string; priceNgn: number; stock: number }[] }[]
    >(),
    PromoCode.find().sort({ createdAt: -1 }).limit(50).lean<{ code: string; kind: string; value: number; uses: number; maxUses: number; active: boolean; endsAt?: Date | null }[]>(),
    Order.find({ offer: "catalogue", status: "paid", "fulfilment.status": { $in: ["paid", "packed", "shipped"] } }).sort({ paidAt: 1 }).limit(100).lean<OrderRow[]>(),
    Order.find({ offer: "catalogue", status: { $in: ["paid", "refunded"] } }).sort({ paidAt: -1 }).limit(30).lean<OrderRow[]>(),
  ]);
  const people = await User.find({ _id: { $in: [...toFulfil, ...recent].map((o) => o.userId) } }, { firstName: 1, lastName: 1, email: 1 }).lean<
    { _id: unknown; firstName: string; lastName: string; email: string }[]
  >();
  const ratings = await ratingSummary("product", products.map((p) => p._id));
  const who = new Map(people.map((p) => [String(p._id), `${p.firstName} ${p.lastName} · ${p.email}`]));
  const lineText = (o: OrderRow) => o.items.map((l) => `${l.qty} × ${l.name}${l.variant ? ` (${l.variant})` : ""}`).join(", ");

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Store"
        title={
          <>
            Merch and <Accent>orders.</Accent>
          </>
        }
        description="Products, stock and promo codes, and every catalogue order. Stock is held for 30 minutes while someone pays. Delivery fees are agreed with the buyer and paid on receipt."
      />

      <Panel title={`To fulfil (${toFulfil.length})`}>
        {toFulfil.length ? (
          <ul className="space-y-4">
            {toFulfil.map((o) => (
              <li key={o.reference} className="grid gap-4 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10 lg:grid-cols-2">
                <div className="space-y-1 text-sm">
                  <p className="text-xs uppercase tracking-widest text-gold">
                    {STEP[o.fulfilment?.status ?? "paid"]} · {o.reference}
                  </p>
                  <p className="text-bone">{lineText(o)}</p>
                  <p className="text-ash">
                    {o.amount ? `${naira(o.amount)} paid` : "Nothing to pay"} {o.paidAt ? formatDateTime(o.paidAt) : ""}
                    {o.promoCode ? ` · ${o.promoCode}` : ""}
                  </p>
                  <p className="text-ash">
                    {o.delivery?.name} · {o.delivery?.phone}
                  </p>
                  <p className="text-ash">
                    {o.delivery?.address}
                    {o.delivery?.area ? `, ${o.delivery.area}` : ""}
                  </p>
                  {o.delivery?.note && <p className="text-ash">Note: {o.delivery.note}</p>}
                  {o.fulfilment?.trackingNote && <p className="text-smoke">Told the buyer: {o.fulfilment.trackingNote}</p>}
                </div>
                <FulfilmentActions orderId={String(o._id)} status={o.fulfilment?.status ?? "paid"} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing to pack" body="Paid merch orders show up here." />
        )}
      </Panel>

      <Panel title="Products">
        <div className="space-y-6">
          {products.length ? (
            <ul className="space-y-4">
              {products.map((p) => (
                <li key={p.slug} className="space-y-3 rounded-2xl bg-ink-950 p-5 ring-1 ring-white/10">
                  <div>
                    <p className="text-bone">{p.name}</p>
                    <p className="text-sm text-ash">
                      {p.variants.length} variant{p.variants.length === 1 ? "" : "s"} · {p.variants.reduce((s, v) => s + v.stock, 0)} in stock ·{" "}
                      {p.published ? "Listed" : "Draft"}
                    </p>
                    <ReviewsButton
                      slug={p.slug}
                      title={p.name}
                      label={(() => {
                        const r = ratings.get(String(p._id));
                        return r ? `★ ${r.average.toFixed(1)} · ${r.count} review${r.count === 1 ? "" : "s"}` : "No reviews yet";
                      })()}
                    />
                  </div>
                  <details>
                    <summary className="cursor-pointer text-sm text-gold">Edit</summary>
                    <div className="mt-4">
                      <ProductForm
                        product={{
                          slug: p.slug,
                          name: p.name,
                          category: p.category,
                          description: p.description ?? "",
                          photos: (p.photos ?? []).join("\n"),
                          badge: p.badge ?? "",
                          variants: p.variants.map((v) => [v.size ?? "", v.colour ?? "", v.colourHex ?? "", v.priceNgn, v.stock].join(" | ")).join("\n"),
                          published: p.published,
                        }}
                      />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No products yet" body="Add the first one below." />
          )}
          <details>
            <summary className="cursor-pointer text-sm text-gold">Add a product</summary>
            <div className="mt-4">
              <ProductForm />
            </div>
          </details>
        </div>
      </Panel>

      <Panel title="Promo codes">
        <div className="space-y-6">
          {promos.length > 0 && (
            <ul className="space-y-2 text-sm">
              {promos.map((p) => (
                <li key={p.code} className="flex flex-wrap items-center justify-between gap-2 text-ash">
                  <span className="text-bone">
                    {p.code} · {p.kind === "percent" ? `${p.value}% off` : `${naira(p.value)} off`} · used {p.uses}
                    {p.maxUses ? ` of ${p.maxUses}` : ""}
                    {p.endsAt ? ` · ends ${formatDateTime(p.endsAt)}` : ""} · {p.active ? "On" : "Off"}
                  </span>
                  <PromoToggle code={p.code} active={p.active} />
                </li>
              ))}
            </ul>
          )}
          <PromoForm />
        </div>
      </Panel>

      <Panel title="Recent orders (tickets, Library and merch)">
        {recent.length ? (
          <ul className="space-y-2 text-sm">
            {recent.map((o) => (
              <li key={o.reference} className="flex flex-wrap items-center justify-between gap-2 text-ash">
                <span>
                  <span className="text-bone">{lineText(o)}</span> · {naira(o.amount)} · {who.get(String(o.userId)) ?? "Former member"} ·{" "}
                  {o.status === "refunded" ? "Refunded" : o.fulfilment?.status ? STEP[o.fulfilment.status] : "Paid"}
                </span>
                {o.status === "paid" && o.amount > 0 && <RefundButton orderId={String(o._id)} amount={naira(o.amount)} />}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No orders yet" body="Paid catalogue orders show up here." />
        )}
      </Panel>
    </div>
  );
}
