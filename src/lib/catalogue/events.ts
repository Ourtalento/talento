import { randomBytes } from "crypto";
import { Types } from "mongoose";
import { renderQrPng } from "../qr-code";
import { CatalogueError, naira } from "./common";
import { Event } from "../../models/Event";
import { EventBooking } from "../../models/EventBooking";

const JOIN_OPENS_MS = 30 * 60 * 1000;

export type EventLike = {
  _id: Types.ObjectId | string;
  slug: string;
  title: string;
  description?: string | null;
  coverUrl?: string | null;
  mode?: string | null;
  venue?: string | null;
  joinUrl?: string | null;
  startsAt: Date;
  endsAt: Date;
  capacity?: number | null;
  priceNgn?: number | null;
  pricePoints?: number | null;
  registrationOpen?: boolean | null;
  published?: boolean | null;
  cancelledAt?: Date | null;
};

type BookingLike = {
  _id: unknown;
  status: string;
  ticketCode: string;
  checkedInAt?: Date | null;
  holdExpiresAt?: Date | null;
};

export function newTicketCode() {
  return `OT-${randomBytes(5).toString("hex").toUpperCase()}`;
}

/** Places taken: confirmed bookings and pending ones still inside their hold. */
export async function placesTaken(eventId: unknown, now = new Date()) {
  return EventBooking.countDocuments({
    eventId,
    $or: [{ status: "confirmed" }, { status: "pending", holdExpiresAt: { $gt: now } }],
  });
}

export function toAppEvent(event: EventLike, extra: { taken: number; booking?: BookingLike | null; now?: Date }) {
  const now = extra.now ?? new Date();
  const capacity = event.capacity ?? 0;
  const spotsLeft = capacity ? Math.max(0, capacity - extra.taken) : null;
  const booking = extra.booking && extra.booking.status !== "cancelled" ? extra.booking : null;
  const confirmed = booking?.status === "confirmed";
  const ended = event.endsAt.getTime() < now.getTime();
  const joinOpen =
    confirmed && event.mode === "online" && !event.cancelledAt && event.startsAt.getTime() - JOIN_OPENS_MS <= now.getTime() && !ended;
  return {
    id: event.slug,
    title: event.title,
    description: event.description ?? "",
    coverUrl: event.coverUrl ?? "",
    online: event.mode === "online",
    venue: event.venue ?? "",
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    priceNgn: event.priceNgn ?? 0,
    formatted: naira(event.priceNgn ?? 0),
    pricePoints: event.pricePoints ?? 0,
    capacity,
    spotsLeft,
    soldOut: spotsLeft === 0,
    registrationOpen: Boolean(event.registrationOpen) && !event.cancelledAt && !ended,
    cancelled: Boolean(event.cancelledAt),
    ended,
    booking: booking
      ? {
          status: booking.status as "pending" | "confirmed",
          ticketCode: confirmed ? booking.ticketCode : null,
          checkedIn: Boolean(booking.checkedInAt),
        }
      : null,
    joinUrl: joinOpen ? (event.joinUrl ?? "") : "",
  };
}

export type AppEvent = ReturnType<typeof toAppEvent>;

/** The upcoming published events, with the viewer's bookings. */
export async function listAppEvents(userId: string, now = new Date()) {
  const events = await Event.find({ published: true, endsAt: { $gte: new Date(now.getTime() - 60 * 60 * 1000) } })
    .sort({ startsAt: 1 })
    .limit(50)
    .lean<EventLike[]>();
  const bookings = await EventBooking.find({ userId, eventId: { $in: events.map((e) => e._id) } }).lean<
    (BookingLike & { eventId: unknown })[]
  >();
  const byEvent = new Map(bookings.map((b) => [String(b.eventId), b]));
  return Promise.all(
    events.map(async (e) =>
      toAppEvent(e, { taken: await placesTaken(e._id, now), booking: liveBooking(byEvent.get(String(e._id)), now), now })
    )
  );
}

/** A pending booking past its hold no longer counts. */
export function liveBooking<T extends BookingLike>(booking: T | undefined | null, now = new Date()) {
  if (!booking) return null;
  if (booking.status === "pending" && booking.holdExpiresAt && booking.holdExpiresAt.getTime() <= now.getTime()) return null;
  return booking;
}

export async function findPublishedEvent(slug: string) {
  const event = await Event.findOne({ slug: slug.toLowerCase(), published: true }).lean<EventLike>();
  if (!event) throw new CatalogueError("Event not found.", 404);
  return event;
}

/** Checks an event can take one more booking right now. */
export async function assertBookable(event: EventLike, userId: string, now = new Date()) {
  if (event.cancelledAt) throw new CatalogueError("This event was cancelled.", 409);
  if (!event.registrationOpen || event.endsAt.getTime() < now.getTime()) throw new CatalogueError("Registration is closed.", 409);
  const existing = liveBooking(await EventBooking.findOne({ eventId: event._id, userId }).lean<BookingLike>(), now);
  if (existing?.status === "confirmed") throw new CatalogueError("You already have a ticket.", 409);
  if (event.capacity && (await placesTaken(event._id, now)) >= event.capacity) throw new CatalogueError("This event is full.", 409);
}

/**
 * Creates (or refreshes) the viewer's booking. Free events confirm straight
 * away; paid ones stay pending, holding a place until `holdUntil`.
 */
export async function reserveBooking(event: EventLike, userId: string, opts: { orderId?: unknown; holdUntil?: Date | null; confirm: boolean }) {
  const now = new Date();
  const booking = await EventBooking.findOneAndUpdate(
    { eventId: event._id, userId, status: { $ne: "confirmed" } },
    {
      $set: {
        status: opts.confirm ? "confirmed" : "pending",
        orderId: opts.orderId ?? null,
        holdExpiresAt: opts.confirm ? null : (opts.holdUntil ?? null),
        confirmedAt: opts.confirm ? now : null,
      },
      $setOnInsert: { ticketCode: newTicketCode() },
    },
    { upsert: true, new: true }
  ).catch((error: { code?: number }) => {
    if (error.code === 11000) throw new CatalogueError("You already have a ticket.", 409);
    throw error;
  });
  // Two people took the last place at once: the later one gives it back.
  if (event.capacity && (await placesTaken(event._id, now)) > event.capacity) {
    const latest = await EventBooking.findOne({ eventId: event._id, status: { $ne: "cancelled" } }).sort({ updatedAt: -1 });
    if (latest && String(latest._id) === String(booking._id)) {
      await EventBooking.deleteOne({ _id: booking._id, status: { $ne: "confirmed" } });
      throw new CatalogueError("This event is full.", 409);
    }
  }
  return booking;
}

/** A ticket QR as a data URL. It carries only the ticket code. */
export async function ticketQrDataUrl(ticketCode: string) {
  const png = await renderQrPng(JSON.stringify({ v: 1, ticket: ticketCode }));
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** Reads a ticket code typed at the door or scanned from a QR. */
export function parseTicketCode(input: string) {
  const raw = input.trim();
  try {
    const parsed = JSON.parse(raw) as { ticket?: string };
    if (parsed.ticket) return parsed.ticket.toUpperCase();
  } catch {
    // Not JSON: a typed code.
  }
  return raw.toUpperCase();
}
