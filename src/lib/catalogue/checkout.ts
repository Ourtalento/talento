import { randomBytes } from "crypto";
import mongoose, { Types } from "mongoose";
import { sendPushToUser } from "../app-push";
import { sendGrowthEmail } from "../mailer";
import { getPaystackBaseAmount } from "../programs";
import { CatalogueError, HOLD_MS, naira } from "./common";
import { assertBookable, findPublishedEvent, reserveBooking, type EventLike } from "./events";
import { canOpen, findPublishedItem, ownedItemIds, type LibraryViewer } from "./library";
import { choosePoints, holdOrderPoints, retakeOrderPoints, returnOrderPoints, type PointsChoice } from "./order-points";
import { findPublishedProduct, promoDiscount, returnStock, takeStock, variantLabel } from "./products";
import { Entitlement } from "../../models/Entitlement";
import { Event } from "../../models/Event";
import { EventBooking } from "../../models/EventBooking";
import { FULFILMENT_STEPS, Order } from "../../models/Order";
import { PromoCode } from "../../models/PromoCode";
import { User } from "../../models/User";

/**
 * One checkout for the app's catalogue. A basket is either merch (any number
 * of lines), one event ticket, or one Library item. Every price comes from the
 * database; the phone only says what it wants. Merch stock and event places
 * are held for 30 minutes while the person pays, and put back if they don't.
 */

const MAX_QTY = 10;
const MAX_LINES = 20;

export type BasketInput = {
  items?: { type?: string; id?: string; sku?: string; qty?: number }[];
  promoCode?: string;
  /** Growth points to use, in steps of 100. Library items and merch only. */
  points?: number;
  delivery?: { name?: string; phone?: string; address?: string; area?: string; note?: string };
};

type Line = {
  type: "event" | "library" | "product";
  refId: Types.ObjectId | string;
  slug?: string;
  sku: string;
  name: string;
  variant: string;
  qty: number;
  unitPrice: number;
};

export type Quote = {
  kind: "merch" | "event" | "library";
  lines: Line[];
  subtotal: number;
  discount: number;
  promoCode: string;
  /** Points used, the naira they take off, and what the person could use. */
  points: PointsChoice;
  total: number;
  event: EventLike | null;
  delivery: { name: string; phone: string; address: string; area: string; note: string };
};

const clean = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

/** Works out the basket's lines and total, checking everything can be bought. */
export async function quoteBasket(viewer: LibraryViewer, input: BasketInput): Promise<Quote> {
  await releaseExpiredHolds();
  const items = Array.isArray(input.items) ? input.items.slice(0, MAX_LINES) : [];
  if (!items.length) throw new CatalogueError("Your basket is empty.");
  const types = new Set(items.map((i) => i.type));
  if (types.size > 1) throw new CatalogueError("Pay for tickets, Library items and merch separately.");
  const type = items[0].type;

  if (type === "event") {
    if (items.length > 1) throw new CatalogueError("Book one event at a time.");
    const event = await findPublishedEvent(String(items[0].id ?? ""));
    await assertBookable(event, viewer.id);
    const price = event.priceNgn ?? 0;
    return {
      kind: "event",
      lines: [{ type: "event", refId: event._id, slug: event.slug, sku: "", name: event.title, variant: "Ticket", qty: 1, unitPrice: price }],
      subtotal: price,
      discount: 0,
      promoCode: "",
      points: await choosePoints(viewer.id, "event", price, input.points),
      total: price,
      event,
      delivery: { name: "", phone: "", address: "", area: "", note: "" },
    };
  }

  if (type === "library") {
    if (items.length > 1) throw new CatalogueError("Buy one Library item at a time.");
    const item = await findPublishedItem(String(items[0].id ?? ""));
    const owned = (await ownedItemIds(viewer.id)).has(String(item._id));
    if (item.access !== "paid" || !item.priceNgn) throw new CatalogueError("This isn’t for sale.");
    if (owned || canOpen(item, viewer, owned)) throw new CatalogueError("You already have this.", 409);
    const points = await choosePoints(viewer.id, "library", item.priceNgn, input.points);
    return {
      kind: "library",
      lines: [{ type: "library", refId: item._id, slug: item.slug, sku: "", name: item.title, variant: item.type, qty: 1, unitPrice: item.priceNgn }],
      subtotal: item.priceNgn,
      discount: 0,
      promoCode: "",
      points,
      total: item.priceNgn - points.discount,
      event: null,
      delivery: { name: "", phone: "", address: "", area: "", note: "" },
    };
  }

  if (type !== "product") throw new CatalogueError("Something in your basket can’t be bought.");

  const lines: Line[] = [];
  for (const raw of items) {
    const qty = Math.floor(Number(raw.qty ?? 1));
    if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY) throw new CatalogueError(`Choose between 1 and ${MAX_QTY} of each item.`);
    const product = await findPublishedProduct(String(raw.id ?? ""));
    const variant = product.variants.find((v) => v.sku === String(raw.sku ?? ""));
    if (!variant) throw new CatalogueError(`Choose a size or colour for ${product.name}.`);
    const existing = lines.find((l) => l.sku === variant.sku && String(l.refId) === String(product._id));
    if (existing) existing.qty += qty;
    else lines.push({ type: "product", refId: product._id, slug: product.slug, sku: variant.sku, name: product.name, variant: variantLabel(variant), qty, unitPrice: variant.priceNgn });
  }
  const subtotal = lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
  const promo = input.promoCode?.trim() ? await promoDiscount(input.promoCode, subtotal) : null;

  const d = input.delivery ?? {};
  const delivery = {
    name: clean(d.name, 100),
    phone: clean(d.phone, 30),
    address: clean(d.address, 300),
    area: clean(d.area, 100),
    note: clean(d.note, 300),
  };
  if (!delivery.name || !delivery.phone || !delivery.address) throw new CatalogueError("Add your name, phone number and delivery address.");

  const afterPromo = subtotal - (promo?.discount ?? 0);
  const points = await choosePoints(viewer.id, "merch", afterPromo, input.points);
  return {
    kind: "merch",
    lines,
    subtotal,
    discount: promo?.discount ?? 0,
    promoCode: promo?.code ?? "",
    points,
    total: afterPromo - points.discount,
    event: null,
    delivery,
  };
}

export function newCatalogueReference() {
  return `OTC-${Date.now()}-${randomBytes(5).toString("hex")}`;
}

/**
 * Saves a pending order and holds what it needs: merch units come off stock
 * and event places are reserved. If any unit has just sold out, everything
 * taken so far is put back.
 */
export async function createCatalogueOrder(userId: string, quote: Quote, now = new Date()) {
  const holdExpiresAt = new Date(now.getTime() + HOLD_MS);
  const taken: Line[] = [];
  for (const line of quote.lines.filter((l) => l.type === "product")) {
    if (!(await takeStock(line.refId, line.sku, line.qty))) {
      await Promise.all(taken.map((t) => returnStock(t.refId, t.sku, t.qty)));
      throw new CatalogueError(`${line.name}${line.variant ? ` (${line.variant})` : ""} just sold out. Update your basket and try again.`, 409);
    }
    taken.push(line);
  }

  let order;
  try {
    const fields = {
      userId,
      offer: "catalogue",
      listPrice: quote.subtotal,
      amount: quote.total,
      currency: "NGN",
      reference: newCatalogueReference(),
      status: "pending",
      items: quote.lines,
      subtotal: quote.subtotal,
      discount: quote.discount,
      promoCode: quote.promoCode,
      delivery: quote.delivery,
      holdExpiresAt,
      pointsUsed: quote.points.points,
      pointsDiscount: quote.points.discount,
      pointsHeld: quote.points.points > 0,
    };
    if (quote.points.points > 0) {
      // The order and the points spend land together or not at all.
      order = await mongoose.connection.transaction(async (session) => {
        const [created] = await Order.create([fields], { session });
        await holdOrderPoints(session, userId, created._id, quote.points.points);
        return created;
      });
    } else {
      order = await Order.create(fields);
    }
  } catch (error) {
    // The order couldn't be saved: nothing is holding these units, so put them back.
    await Promise.all(taken.map((t) => returnStock(t.refId, t.sku, t.qty)));
    throw error;
  }

  if (quote.event) {
    try {
      await reserveBooking(quote.event, userId, { orderId: order._id, holdUntil: holdExpiresAt, confirm: false });
    } catch (error) {
      await Order.updateOne({ _id: order._id }, { $set: { status: "failed", holdReleased: true } });
      throw error;
    }
  }
  return order;
}

type OrderDoc = Awaited<ReturnType<typeof Order.findOne>> & {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  reference: string;
  amount: number;
  items: Line[];
  promoCode?: string;
  holdReleased?: boolean;
  status: string;
};

/**
 * Marks a catalogue order paid and hands it out, exactly once: tickets are
 * confirmed, Library items unlocked and merch queued for packing. A payment
 * that lands after its hold ran out still counts: what it needs is taken again.
 */
export async function applyCataloguePaid(orderId: unknown, paidAt = new Date()) {
  const claimed = (await Order.findOneAndUpdate(
    { _id: orderId, offer: "catalogue", status: { $in: ["pending", "failed"] } },
    { $set: { status: "paid", paidAt } },
    { new: true }
  )) as OrderDoc | null;
  if (!claimed) return { applied: false as const };
  // Paid after its points were given back: take them again if possible.
  await retakeOrderPoints(claimed._id);

  if (claimed.holdReleased) {
    for (const line of claimed.items.filter((l) => l.type === "product")) {
      if (!(await takeStock(line.refId, line.sku, line.qty))) {
        // Sold out meanwhile: take it anyway so the team sees it, and say so.
        await returnStock(line.refId, line.sku, -line.qty);
        console.error("Catalogue order paid after its hold and oversold", claimed.reference, line.sku);
      }
    }
    await Order.updateOne({ _id: claimed._id }, { $set: { holdReleased: false } });
  }

  const user = await User.findById(claimed.userId, { email: 1, firstName: 1 }).lean<{ email: string; firstName: string }>();
  const kind = claimed.items[0]?.type;

  if (kind === "event") {
    const line = claimed.items[0];
    const event = await Event.findById(line.refId).lean<EventLike>();
    if (event) {
      const booking = await reserveBooking(event, String(claimed.userId), { orderId: claimed._id, confirm: true }).catch(async () =>
        // Full since the hold ran out: confirm anyway; they paid.
        EventBooking.findOneAndUpdate({ eventId: event._id, userId: claimed.userId }, { $set: { status: "confirmed", confirmedAt: paidAt } }, { new: true })
      );
      await notifyTicket(String(claimed.userId), user, event, booking?.ticketCode ?? "");
    }
  } else if (kind === "library") {
    const line = claimed.items[0];
    await Entitlement.updateOne(
      { userId: claimed.userId, itemId: line.refId },
      { $set: { source: "purchase", orderId: claimed._id, revokedAt: null } },
      { upsert: true }
    );
    await sendPushToUser(claimed.userId, { title: "It’s yours", body: `${line.name} is unlocked in your Library.`, data: { url: "/library" } });
  } else {
    await Order.updateOne(
      { _id: claimed._id },
      { $set: { "fulfilment.status": "paid" }, $push: { "fulfilment.history": { status: "paid", at: paidAt } } }
    );
    await sendPushToUser(claimed.userId, {
      title: "Order received",
      body: "We’re packing it. You’ll get a message when it ships.",
      data: { url: `/order/${claimed.reference}` },
    });
    if (user?.email) {
      await sendGrowthEmail({
        email: user.email,
        subject: "Your Ourtalento order",
        message: `Hi ${user.firstName},\n\nThanks for your order (${claimed.reference}). We’re packing it now.\n\n${claimed.items
          .map((l) => `${l.qty} × ${l.name}${l.variant ? ` (${l.variant})` : ""}`)
          .join("\n")}\n\nTotal paid: ${naira(claimed.amount)}. The delivery fee is agreed with you when we arrange delivery, and paid on receipt.`,
      }).catch((error) => console.error("Order email failed", error));
    }
  }

  if (claimed.promoCode) await PromoCode.updateOne({ code: claimed.promoCode }, { $inc: { uses: 1 } });
  return { applied: true as const, order: claimed };
}

async function notifyTicket(userId: string, user: { email: string; firstName: string } | null, event: EventLike, ticketCode: string) {
  await sendPushToUser(userId, { title: "You’re booked", body: `Your ticket for ${event.title} is in the app.`, data: { url: `/event/${event.slug}` } });
  if (user?.email) {
    const when = event.startsAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos", dateStyle: "full", timeStyle: "short" });
    await sendGrowthEmail({
      email: user.email,
      subject: `Your ticket: ${event.title}`,
      message: `Hi ${user.firstName},\n\nYou’re booked for ${event.title}.\n\nWhen: ${when}\nWhere: ${event.mode === "online" ? "Online (the link appears in the app 30 minutes before)" : event.venue}\nTicket: ${ticketCode}\n\nShow the QR code in the Ourtalento app at the door.`,
    }).catch((error) => console.error("Ticket email failed", error));
  }
}

/** Confirms a free event booking straight away, with no order. */
export async function bookFreeEvent(slug: string, userId: string) {
  const event = await findPublishedEvent(slug);
  if (event.priceNgn) throw new CatalogueError("This event needs a ticket. Pay for it at checkout.", 409);
  await assertBookable(event, userId);
  const booking = await reserveBooking(event, userId, { confirm: true });
  const user = await User.findById(userId, { email: 1, firstName: 1 }).lean<{ email: string; firstName: string }>();
  await notifyTicket(userId, user, event, booking.ticketCode);
  return { event, booking };
}

type PaystackLikeTransaction = {
  reference?: string;
  status?: string;
  amount?: number;
  requested_amount?: number;
  currency?: string;
  paid_at?: string | null;
  metadata?: Record<string, string> | null;
};

export function isCatalogueTransaction(transaction?: PaystackLikeTransaction | null) {
  return transaction?.metadata?.kind === "catalogue";
}

/** Applies a successful Paystack charge to its catalogue order, checking the amount. */
export async function applyCataloguePayment(transaction: PaystackLikeTransaction) {
  if (!transaction.reference || transaction.status !== "success") return { ok: false as const, reason: "not_successful" };
  const order = await Order.findOne({ reference: transaction.reference, offer: "catalogue" });
  if (!order) return { ok: false as const, reason: "order_not_found" };
  const paid = getPaystackBaseAmount({ amount: transaction.amount ?? 0, requested_amount: transaction.requested_amount }, order.amount);
  if (transaction.currency !== "NGN" || Math.round(paid * 100) !== Math.round(order.amount * 100)) {
    return { ok: false as const, reason: "amount_mismatch" };
  }
  const result = await applyCataloguePaid(order._id, transaction.paid_at ? new Date(transaction.paid_at) : new Date());
  return { ok: true as const, applied: result.applied };
}

/** Puts back the stock and places held by one unpaid order, once. */
export async function releaseHold(orderId: unknown, markFailed = true) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, offer: "catalogue", status: "pending", holdReleased: { $ne: true } },
    { $set: { holdReleased: true, ...(markFailed ? { status: "failed" } : {}) } },
    { new: true }
  );
  if (!order) return false;
  for (const line of order.items as Line[]) {
    if (line.type === "product") await returnStock(line.refId, line.sku, line.qty);
  }
  await returnOrderPoints(order._id, "Order not paid");
  await EventBooking.deleteMany({ orderId: order._id, status: "pending" });
  return true;
}

/** Releases every hold whose 30 minutes are up. Safe to run as often as needed. */
export async function releaseExpiredHolds(now = new Date(), limit = 200) {
  const expired = await Order.find({ offer: "catalogue", status: "pending", holdReleased: { $ne: true }, holdExpiresAt: { $lte: now } }, { _id: 1 })
    .limit(limit)
    .lean<{ _id: unknown }[]>();
  let released = 0;
  for (const order of expired) if (await releaseHold(order._id)) released += 1;
  return { released };
}

// ---------------------------------------------------------------- fulfilment and refunds

const STEP_MESSAGES: Record<string, { title: string; body: string }> = {
  packed: { title: "Your order is packed", body: "It’s ready to go. We’ll be in touch about delivery." },
  shipped: { title: "Your order is on its way", body: "It has left us. Delivery is paid on receipt." },
  delivered: { title: "Delivered", body: "Your order has arrived. Enjoy it, and keep showing up." },
};

/** Moves a merch order to its next step (or one given), telling the buyer by push and email. */
export async function advanceFulfilment(orderId: string, status: string, trackingNote = "") {
  if (!FULFILMENT_STEPS.includes(status as (typeof FULFILMENT_STEPS)[number]) || status === "paid") {
    throw new CatalogueError("Choose packed, shipped or delivered.");
  }
  if (!Types.ObjectId.isValid(orderId)) throw new CatalogueError("Order not found.", 404);
  const order = await Order.findOne({ _id: orderId, offer: "catalogue", status: "paid", "items.type": "product" });
  if (!order) throw new CatalogueError("Order not found.", 404);
  const now = new Date();
  order.set("fulfilment.status", status);
  if (trackingNote.trim()) order.set("fulfilment.trackingNote", trackingNote.trim().slice(0, 300));
  order.get("fulfilment.history").push({ status, at: now });
  await order.save();

  const message = STEP_MESSAGES[status];
  const note = trackingNote.trim();
  await sendPushToUser(order.userId, { title: message.title, body: note || message.body, data: { url: `/order/${order.reference}` } });
  const user = await User.findById(order.userId, { email: 1, firstName: 1 }).lean<{ email: string; firstName: string }>();
  if (user?.email) {
    await sendGrowthEmail({
      email: user.email,
      subject: `${message.title} (${order.reference})`,
      message: `Hi ${user.firstName},\n\n${message.body}${note ? `\n\n${note}` : ""}`,
    }).catch((error) => console.error("Fulfilment email failed", error));
  }
  return order;
}

/**
 * Refunds a paid catalogue order through Paystack, then takes back what it
 * gave: the ticket, the Library item, and (if not yet shipped) the stock.
 */
export async function refundCatalogueOrder(orderId: string) {
  if (!Types.ObjectId.isValid(orderId)) throw new CatalogueError("Order not found.", 404);
  const order = await Order.findOne({ _id: orderId, offer: "catalogue", status: "paid" });
  if (!order) throw new CatalogueError("Only paid orders can be refunded.", 404);

  if (order.amount > 0 && order.method === "paystack") {
    const response = await fetch("https://api.paystack.co/refund", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY ?? ""}`, "Content-Type": "application/json" },
      body: JSON.stringify({ transaction: order.reference }),
    });
    const body = (await response.json().catch(() => null)) as { status?: boolean; message?: string } | null;
    if (!response.ok || !body?.status) throw new CatalogueError(body?.message ?? "Paystack didn’t accept the refund.", 502);
  }

  const claimed = await Order.findOneAndUpdate({ _id: order._id, status: "paid" }, { $set: { status: "refunded", refundedAt: new Date() } }, { new: true });
  if (!claimed) return order;
  await returnOrderPoints(order._id, "Order refunded");
  const shipped = ["shipped", "delivered"].includes(String(order.get("fulfilment.status")));
  for (const line of order.items as Line[]) {
    if (line.type === "product" && !shipped) await returnStock(line.refId, line.sku, line.qty);
    if (line.type === "library") await Entitlement.updateOne({ userId: order.userId, itemId: line.refId, orderId: order._id }, { $set: { revokedAt: new Date() } });
    if (line.type === "event") await EventBooking.updateOne({ orderId: order._id }, { $set: { status: "cancelled" } });
  }
  await sendPushToUser(order.userId, { title: "Refund on its way", body: `We’ve refunded ${naira(order.amount)} for order ${order.reference}.`, data: { url: "/orders" } });
  return claimed;
}

/** An order as the app's tracking screen shows it. */
export type CatalogueOrderInput = {
  _id: unknown;
  reference: string;
  status: string;
  amount: number;
  subtotal?: number | null;
  discount?: number | null;
  promoCode?: string | null;
  pointsUsed?: number | null;
  pointsDiscount?: number | null;
  items?: Line[] | null;
  delivery?: { name?: string | null; phone?: string | null; address?: string | null; area?: string | null } | null;
  fulfilment?: { status?: string | null; trackingNote?: string | null; history?: { status: string; at: Date }[] | null } | null;
  holdExpiresAt?: Date | null;
  paidAt?: Date | null;
  createdAt?: Date | null;
};

export function toAppCatalogueOrder(order: CatalogueOrderInput) {
  const items = order.items ?? [];
  const first = items[0];
  return {
    id: String(order._id),
    reference: order.reference,
    /** Where the app goes next: the ticket, the Library item, or order tracking. */
    link: first?.type === "event" && first.slug ? `/event/${first.slug}` : first?.type === "library" && first.slug ? `/resource/${first.slug}` : `/order/${order.reference}`,
    kind: (items[0]?.type === "event" ? "event" : items[0]?.type === "library" ? "library" : "merch") as "event" | "library" | "merch",
    status: order.status as "pending" | "paid" | "failed" | "refunded",
    lines: items.map((l) => ({ name: l.name, variant: l.variant, qty: l.qty, unitPrice: l.unitPrice })),
    subtotal: order.subtotal ?? order.amount,
    discount: order.discount ?? 0,
    promoCode: order.promoCode ?? "",
    pointsUsed: order.pointsUsed ?? 0,
    pointsDiscount: order.pointsDiscount ?? 0,
    total: order.amount,
    formatted: naira(order.amount),
    delivery: order.delivery?.address
      ? { name: order.delivery.name ?? "", phone: order.delivery.phone ?? "", address: order.delivery.address ?? "", area: order.delivery.area ?? "" }
      : null,
    fulfilment: order.fulfilment?.status
      ? {
          status: order.fulfilment.status as "paid" | "packed" | "shipped" | "delivered",
          trackingNote: order.fulfilment.trackingNote ?? "",
          history: (order.fulfilment.history ?? []).map((h) => ({ status: h.status, at: h.at })),
        }
      : null,
    holdExpiresAt: order.status === "pending" ? (order.holdExpiresAt ?? null) : null,
    paidAt: order.paidAt ?? null,
    createdAt: order.createdAt ?? null,
  };
}

export type AppCatalogueOrder = ReturnType<typeof toAppCatalogueOrder>;

/**
 * Buys a paid Library item with Growth points instead of money, when the team
 * gave it a points price ("₦5,000 or 10,000 points"). The points come off and
 * the order is saved in one go, then it's unlocked like any paid order.
 */
export async function buyLibraryWithPoints(viewer: LibraryViewer, slug: string) {
  const item = await findPublishedItem(slug);
  const owned = (await ownedItemIds(viewer.id)).has(String(item._id));
  if (owned || canOpen(item, viewer, owned)) throw new CatalogueError("You already have this.", 409);
  const price = item.pricePoints ?? 0;
  if (item.access !== "paid" || !price) throw new CatalogueError("This can’t be bought with points.");
  const user = await User.findById(viewer.id, { pointsBalance: 1 }).lean<{ pointsBalance?: number }>();
  if ((user?.pointsBalance ?? 0) < price) throw new CatalogueError(`You need ${price.toLocaleString()} points for this.`, 409);

  const order = await mongoose.connection.transaction(async (session) => {
    const [created] = await Order.create(
      [
        {
          userId: viewer.id,
          offer: "catalogue",
          listPrice: item.priceNgn ?? 0,
          amount: 0,
          currency: "NGN",
          reference: newCatalogueReference(),
          status: "pending",
          items: [{ type: "library", refId: item._id, slug: item.slug, sku: "", name: item.title, variant: item.type, qty: 1, unitPrice: item.priceNgn ?? 0 }],
          subtotal: item.priceNgn ?? 0,
          discount: 0,
          promoCode: "",
          pointsUsed: price,
          pointsDiscount: item.priceNgn ?? 0,
          pointsHeld: true,
        },
      ],
      { session }
    );
    await holdOrderPoints(session, viewer.id, created._id, price);
    return created;
  });
  await applyCataloguePaid(order._id);
  return order;
}
