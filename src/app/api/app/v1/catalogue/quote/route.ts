import { readJson } from "../../../../../../lib/app-http";
import { quoteBasket, type BasketInput } from "../../../../../../lib/catalogue/checkout";
import { naira } from "../../../../../../lib/catalogue/common";
import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";

/** Prices a basket (and checks a promo code) without holding anything. */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    const body = (await readJson(request)) as BasketInput;
    // A quote doesn't need the address yet.
    const quote = await quoteBasket(viewer, { ...body, delivery: { name: "-", phone: "-", address: "-", ...body.delivery } });
    return ok({
      lines: quote.lines.map((l) => ({ name: l.name, variant: l.variant, qty: l.qty, unitPrice: l.unitPrice })),
      subtotal: quote.subtotal,
      discount: quote.discount,
      promoCode: quote.promoCode,
      points: { used: quote.points.points, discount: quote.points.discount, balance: quote.points.balance, max: quote.points.max, step: 100, nairaPerStep: 500 },
      total: quote.total,
      formatted: naira(quote.total),
    });
  } catch (error) {
    return catalogueAppError(error);
  }
}
