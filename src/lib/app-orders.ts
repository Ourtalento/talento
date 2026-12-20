import { formatOfferMoney, getOffer, type OfferCode, type OfferCurrency } from "./offers";

const OFFER_CODES: readonly string[] = ["audit", "brand_build", "growth_circle"] satisfies OfferCode[];

type OrderInput = {
  _id: unknown;
  offer: string;
  amount: number;
  currency?: string | null;
  reference: string;
  status: "pending" | "paid" | "failed" | "refunded";
  items?: { name: string; qty: number }[] | null;
  method?: string | null;
  paidAt?: Date | null;
  createdAt?: Date | null;
};

function catalogueName(items: { name: string; qty: number }[]) {
  if (!items.length) return "Order";
  const rest = items.length - 1;
  return rest ? `${items[0].name} and ${rest} more` : items[0].name;
}

/** An order as the app shows it in billing history and on the confirmation screen. */
export function toAppOrder(order: OrderInput) {
  const currency: OfferCurrency = order.currency === "USD" ? "USD" : "NGN";
  return {
    id: String(order._id),
    reference: order.reference,
    type:
      order.offer === "growth_circle"
        ? ("membership" as const)
        : order.offer === "catalogue"
          ? ("catalogue" as const)
          : ("programme" as const),
    offer: order.offer,
    name: OFFER_CODES.includes(order.offer)
      ? getOffer(order.offer as OfferCode).name
      : order.offer === "catalogue"
        ? catalogueName(order.items ?? [])
        : order.offer,
    amount: order.amount,
    currency,
    formatted: formatOfferMoney(order.amount, currency),
    status: order.status,
    method: order.method === "manual" ? "manual" : "paystack",
    paidAt: order.paidAt ?? null,
    createdAt: order.createdAt ?? null,
  };
}

export type AppOrder = ReturnType<typeof toAppOrder>;
