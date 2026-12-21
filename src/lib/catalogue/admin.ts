import { Types } from "mongoose";
import { sendPushToUser } from "../app-push";
import { audit } from "../audit";
import { isLeadOrAdmin } from "../coaching";
import { CatalogueError, slugify } from "./common";
import { parseTicketCode } from "./events";
import { LIBRARY_FOLDER } from "./library";
import { Entitlement } from "../../models/Entitlement";
import { Event, EVENT_MODES } from "../../models/Event";
import { EventBooking } from "../../models/EventBooking";
import { LIBRARY_ACCESS, LIBRARY_TYPES, LibraryItem } from "../../models/LibraryItem";
import { Product } from "../../models/Product";
import { PromoCode } from "../../models/PromoCode";
import { User } from "../../models/User";
import { awardForEvent } from "../points-earning";

/**
 * The team side of the catalogue: events, Library items, merch and promo
 * codes. Admins and the lead coach only. Forms send plain fields; lists such
 * as variants and lessons are one per line, parts separated by "|".
 */

type Coach = { _id: Types.ObjectId | string; role: string; isLeadCoach?: boolean | null };
type Input = Record<string, unknown>;

export function requireCatalogueTeam(coach: Coach) {
  if (!isLeadOrAdmin(coach)) throw new CatalogueError("Only admins and the lead coach can manage the catalogue.", 403);
}

const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const yes = (value: unknown) => value === true || value === "on" || value === "true";
const lines = (value: unknown) =>
  String(value ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const money = (value: unknown, label: string) => {
  const n = Number(String(value ?? "0").replace(/[,₦\s]/g, "") || 0);
  if (!Number.isFinite(n) || n < 0) throw new CatalogueError(`${label} must be a number.`);
  return Math.round(n);
};

/** "2026-12-28T14:00" from a datetime-local field, read as Lagos time. */
export function lagosDateTime(value: unknown, label: string) {
  const raw = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) throw new CatalogueError(`Choose the ${label}.`);
  const date = new Date(`${raw}:00+01:00`);
  if (Number.isNaN(date.getTime())) throw new CatalogueError(`Choose the ${label}.`);
  return date;
}

/** The reverse, for filling a datetime-local field. */
export function toLagosInput(date: Date | null | undefined) {
  if (!date) return "";
  return new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);
}

const httpsUrl = (value: unknown, label: string) => {
  const url = text(value, 500);
  if (url && !/^https:\/\//i.test(url)) throw new CatalogueError(`${label} must start with https://`);
  return url;
};

async function uniqueSlug(model: { exists: (filter: object) => Promise<unknown> }, wanted: string, currentId?: unknown) {
  const base = slugify(wanted) || "item";
  let slug = base;
  for (let i = 2; await model.exists({ slug, ...(currentId ? { _id: { $ne: currentId } } : {}) }); i += 1) slug = `${base}-${i}`;
  return slug;
}

// ---------------------------------------------------------------- events

function eventFields(input: Input) {
  const title = text(input.title, 140);
  if (!title) throw new CatalogueError("Give the event a title.");
  const startsAt = lagosDateTime(input.startsAt, "start time");
  const endsAt = lagosDateTime(input.endsAt, "end time");
  if (endsAt <= startsAt) throw new CatalogueError("The event must end after it starts.");
  const mode = EVENT_MODES.includes(input.mode as (typeof EVENT_MODES)[number]) ? String(input.mode) : "in_person";
  const venue = text(input.venue, 200);
  const joinUrl = httpsUrl(input.joinUrl, "The join link");
  if (mode === "in_person" && !venue) throw new CatalogueError("Add the venue.");
  if (mode === "online" && !joinUrl) throw new CatalogueError("Add the join link for an online event.");
  return {
    title,
    description: text(input.description, 4000),
    coverUrl: httpsUrl(input.coverUrl, "The cover image"),
    mode,
    venue: venue || (mode === "online" ? "Online" : ""),
    joinUrl,
    startsAt,
    endsAt,
    capacity: Math.floor(money(input.capacity, "Capacity")),
    priceNgn: money(input.priceNgn, "The price"),
    pricePoints: money(input.pricePoints, "The points price"),
    registrationOpen: yes(input.registrationOpen),
    published: yes(input.published),
  };
}

export async function saveEvent(coach: Coach, input: Input, slug?: string) {
  requireCatalogueTeam(coach);
  const fields = eventFields(input);
  if (!slug) return Event.create({ ...fields, slug: await uniqueSlug(Event, fields.title) });
  const event = await Event.findOne({ slug });
  if (!event) throw new CatalogueError("Event not found.", 404);
  event.set(fields);
  await event.save();
  return event;
}

/** Cancels an event and tells everyone holding a ticket. Paid tickets are refunded from Orders. */
export async function cancelEvent(coach: Coach, slug: string) {
  requireCatalogueTeam(coach);
  const event = await Event.findOneAndUpdate({ slug, cancelledAt: null }, { $set: { cancelledAt: new Date(), registrationOpen: false } }, { new: true });
  if (!event) throw new CatalogueError("Event not found or already cancelled.", 404);
  const bookings = await EventBooking.find({ eventId: event._id, status: "confirmed" }, { userId: 1 }).lean<{ userId: unknown }[]>();
  await Promise.all(
    bookings.map((b) =>
      sendPushToUser(String(b.userId), {
        title: `${event.title} is cancelled`,
        body: event.priceNgn ? "Sorry about this. We’re refunding your ticket." : "Sorry about this. We’ll let you know about the next one.",
        data: { url: `/event/${event.slug}` },
      })
    )
  );
  return { event, notified: bookings.length };
}

/** Checks a ticket in at the door. Scanning twice says it's already in. */
export async function checkInTicket(coach: Coach, input: string) {
  requireCatalogueTeam(coach);
  const code = parseTicketCode(input);
  if (!code) throw new CatalogueError("Scan or type a ticket code.");
  const booking = await EventBooking.findOne({ ticketCode: code });
  if (!booking) throw new CatalogueError(`No ticket with code ${code}.`, 404);
  const [event, user] = await Promise.all([
    Event.findById(booking.eventId, { title: 1, startsAt: 1 }).lean<{ title: string; startsAt: Date }>(),
    User.findById(booking.userId, { firstName: 1, lastName: 1, email: 1 }).lean<{ firstName: string; lastName: string; email: string }>(),
  ]);
  const who = user ? `${user.firstName} ${user.lastName}` : "Former member";
  if (booking.status !== "confirmed") throw new CatalogueError(`${who}’s ticket for ${event?.title ?? "this event"} isn’t valid (${booking.status}).`, 409);
  const already = Boolean(booking.checkedInAt);
  if (!already) {
    booking.checkedInAt = new Date();
    booking.checkedInBy = coach._id;
    await booking.save();
    await awardForEvent(booking.userId, booking.eventId);
  }
  return { code, name: who, email: user?.email ?? "", event: event?.title ?? "", already, checkedInAt: booking.checkedInAt };
}

/** Everyone with a confirmed ticket, for the attendee list and CSV export. */
export async function eventAttendees(slug: string) {
  const event = await Event.findOne({ slug }).lean<{ _id: unknown; title: string }>();
  if (!event) throw new CatalogueError("Event not found.", 404);
  const bookings = await EventBooking.find({ eventId: event._id, status: "confirmed" }).sort({ confirmedAt: 1 }).lean<
    { userId: unknown; ticketCode: string; confirmedAt?: Date | null; checkedInAt?: Date | null }[]
  >();
  const users = await User.find({ _id: { $in: bookings.map((b) => b.userId) } }, { firstName: 1, lastName: 1, email: 1, phone: 1 }).lean<
    { _id: unknown; firstName: string; lastName: string; email: string; phone?: string }[]
  >();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return {
    event,
    attendees: bookings.map((b) => {
      const u = byId.get(String(b.userId));
      return {
        name: u ? `${u.firstName} ${u.lastName}` : "Former member",
        email: u?.email ?? "",
        phone: u?.phone ?? "",
        ticketCode: b.ticketCode,
        bookedAt: b.confirmedAt ?? null,
        checkedInAt: b.checkedInAt ?? null,
      };
    }),
  };
}

export function toCsv(rows: (string | number | null | undefined)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          // Formula-looking cells are prefixed so spreadsheets don't run them.
          const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
          return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
        })
        .join(",")
    )
    .join("\n");
}

// ---------------------------------------------------------------- library

/** Lessons, one per line: "Title | minutes | link or file id | summary". */
function parseLessons(value: unknown) {
  return lines(value)
    .slice(0, 100)
    .map((line, i) => {
      const [title, minutes, source, summary] = line.split("|").map((p) => p.trim());
      if (!title) throw new CatalogueError(`Lesson ${i + 1} needs a title.`);
      const isUrl = /^https:\/\//i.test(source ?? "");
      if (source && !isUrl && !source.startsWith(`${LIBRARY_FOLDER}/`)) {
        throw new CatalogueError(`Lesson ${i + 1}: use an https:// link or an uploaded file id.`);
      }
      return {
        key: `l${i + 1}`,
        title: title.slice(0, 160),
        minutes: Math.max(0, Math.floor(Number(minutes) || 0)),
        summary: (summary ?? "").slice(0, 600),
        file: { publicId: isUrl ? "" : (source ?? ""), resourceType: "video", url: isUrl ? source : "" },
      };
    });
}

function libraryFields(input: Input) {
  const title = text(input.title, 160);
  if (!title) throw new CatalogueError("Give the item a title.");
  const type = LIBRARY_TYPES.includes(input.type as (typeof LIBRARY_TYPES)[number]) ? String(input.type) : "";
  if (!type) throw new CatalogueError("Choose what kind of item it is.");
  const access = LIBRARY_ACCESS.includes(input.access as (typeof LIBRARY_ACCESS)[number]) ? String(input.access) : "members";
  const priceNgn = money(input.priceNgn, "The price");
  if (access === "paid" && !priceNgn) throw new CatalogueError("Paid items need a price.");
  const filePublicId = text(input.filePublicId, 300);
  if (filePublicId && (!filePublicId.startsWith(`${LIBRARY_FOLDER}/`) || filePublicId.includes(".."))) throw new CatalogueError("Upload the file again.");
  const fileUrl = httpsUrl(input.fileUrl, "The file link");
  const resourceType = ["image", "raw", "video"].includes(String(input.fileResourceType)) ? String(input.fileResourceType) : "raw";
  // Optional audio version (uploads of audio land as Cloudinary "video").
  const audioPublicId = text(input.audioPublicId, 300);
  if (audioPublicId && (!audioPublicId.startsWith(`${LIBRARY_FOLDER}/`) || audioPublicId.includes(".."))) throw new CatalogueError("Upload the audio again.");
  const audioUrl = httpsUrl(input.audioUrl, "The audio link");
  const audioResourceType = ["raw", "video"].includes(String(input.audioResourceType)) ? String(input.audioResourceType) : "video";
  return {
    title,
    type,
    author: text(input.author, 120),
    description: text(input.description, 4000),
    coverUrl: httpsUrl(input.coverUrl, "The cover image"),
    tags: text(input.tags, 300).split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
    pages: Math.floor(money(input.pages, "Pages")),
    minutes: Math.floor(money(input.minutes, "Minutes")),
    whatYouGet: lines(input.whatYouGet).slice(0, 10),
    file: { publicId: filePublicId, resourceType, url: filePublicId ? "" : fileUrl, name: text(input.fileName, 200) },
    audio: {
      publicId: audioPublicId,
      resourceType: audioResourceType,
      url: audioPublicId ? "" : audioUrl,
      name: text(input.audioName, 200),
    },
    lessons: parseLessons(input.lessons),
    access,
    priceNgn: access === "paid" ? priceNgn : 0,
    pricePoints: money(input.pricePoints, "The points price"),
    published: yes(input.published),
  };
}

export async function saveLibraryItem(coach: Coach, input: Input, slug?: string) {
  requireCatalogueTeam(coach);
  const fields = libraryFields(input);
  if (!slug) {
    const position = await LibraryItem.countDocuments();
    const created = await LibraryItem.create({ ...fields, slug: await uniqueSlug(LibraryItem, fields.title), position });
    await audit({
      actor: coach,
      action: "library.create",
      category: "library",
      summary: `Added “${created.title}” to the Library (${priceLabel(fields)})`,
      target: { type: "library", id: created._id },
    });
    return created;
  }
  const item = await LibraryItem.findOne({ slug });
  if (!item) throw new CatalogueError("Item not found.", 404);
  // Keep the uploaded file when the form didn't send a new one.
  if (!fields.file.publicId && !fields.file.url && (item.file?.publicId || item.file?.url) && !yes(input.removeFile)) {
    fields.file = item.file.toObject ? item.file.toObject() : item.file;
  }
  // Same for the audio version.
  if (!fields.audio.publicId && !fields.audio.url && (item.audio?.publicId || item.audio?.url) && !yes(input.removeAudio)) {
    fields.audio = item.audio.toObject ? item.audio.toObject() : item.audio;
  }
  const before = priceLabel(item);
  item.set(fields);
  await item.save();
  const after = priceLabel(fields);
  await audit({
    actor: coach,
    action: "library.update",
    category: "library",
    summary: `Edited “${item.title}”${before !== after ? `: ${before} → ${after}` : ""}`,
    target: { type: "library", id: item._id },
  });
  return item;
}

function priceLabel(item: { access?: string | null; priceNgn?: number | null; pricePoints?: number | null; published?: boolean | null }) {
  const price =
    item.access === "paid" ? `₦${(item.priceNgn ?? 0).toLocaleString("en-NG")}` : item.access === "members" ? "members only" : "free";
  return `${price}${item.pricePoints ? ` or ${item.pricePoints} points` : ""}${item.published ? "" : ", hidden"}`;
}

/** Shows or hides an item in the app's Library. */
export async function setLibraryPublished(coach: Coach, slug: string, published: boolean) {
  requireCatalogueTeam(coach);
  const item = await LibraryItem.findOneAndUpdate({ slug }, { $set: { published } }, { new: true });
  if (!item) throw new CatalogueError("Item not found.", 404);
  await audit({
    actor: coach,
    action: published ? "library.publish" : "library.hide",
    category: "library",
    summary: `${published ? "Published" : "Hid"} “${item.title}”`,
    target: { type: "library", id: item._id },
  });
  return item;
}

/** Deletes an item nobody owns. Items people paid for or were given can only be hidden. */
export async function deleteLibraryItem(coach: Coach, slug: string) {
  requireCatalogueTeam(coach);
  const item = await LibraryItem.findOne({ slug });
  if (!item) throw new CatalogueError("Item not found.", 404);
  const owners = await Entitlement.countDocuments({ itemId: item._id, revokedAt: null });
  if (owners) {
    throw new CatalogueError(
      `${owners} ${owners === 1 ? "person owns" : "people own"} this item, so it can’t be deleted. Hide it instead.`,
      409
    );
  }
  await item.deleteOne();
  await audit({
    actor: coach,
    action: "library.delete",
    category: "library",
    severity: "warning",
    summary: `Deleted “${item.title}” from the Library`,
    target: { type: "library", id: item._id },
  });
}

/** Gives someone a paid Library item for free. */
export async function giftLibraryItem(coach: Coach, slug: string, email: string) {
  requireCatalogueTeam(coach);
  const item = await LibraryItem.findOne({ slug }, { _id: 1, title: 1 }).lean<{ _id: unknown; title: string }>();
  if (!item) throw new CatalogueError("Item not found.", 404);
  const user = await User.findOne({ email: email.trim().toLowerCase(), deletedAt: null }, { _id: 1 }).lean<{ _id: unknown }>();
  if (!user) throw new CatalogueError(`No account for ${email.trim()}.`, 404);
  await Entitlement.updateOne(
    { userId: user._id, itemId: item._id },
    { $set: { source: "gift", grantedBy: coach._id, revokedAt: null } },
    { upsert: true }
  );
  await audit({
    actor: coach,
    action: "library.gift",
    category: "library",
    summary: `Gave “${item.title}” to ${email.trim().toLowerCase()}`,
    target: { type: "user", id: user._id },
  });
  await sendPushToUser(String(user._id), { title: "A gift for you", body: `${item.title} is now in your Library.`, data: { url: "/library" } });
}

// ---------------------------------------------------------------- products

/** Variants, one per line: "size | colour | #hex | price | stock". The SKU is made from the product and options. */
function parseVariants(value: unknown, slugBase: string) {
  const parsed = lines(value)
    .slice(0, 60)
    .map((line, i) => {
      const [size = "", colour = "", hex = "", price = "", stock = ""] = line.split("|").map((p) => p.trim());
      const priceNgn = money(price, `Variant ${i + 1}’s price`);
      if (!priceNgn) throw new CatalogueError(`Variant ${i + 1} needs a price.`);
      if (hex && !/^#[0-9a-f]{6}$/i.test(hex)) throw new CatalogueError(`Variant ${i + 1}: colours look like #EB8715.`);
      return {
        sku: slugify([slugBase, size, colour].filter(Boolean).join("-")) || `${slugBase}-${i + 1}`,
        size: size.slice(0, 20),
        colour: colour.slice(0, 30),
        colourHex: hex,
        priceNgn,
        stock: Math.floor(money(stock, `Variant ${i + 1}’s stock`)),
      };
    });
  if (!parsed.length) throw new CatalogueError("Add at least one variant, even if it is just a price and stock.");
  const skus = new Set(parsed.map((v) => v.sku));
  if (skus.size !== parsed.length) throw new CatalogueError("Two variants have the same size and colour.");
  return parsed;
}

export async function saveProduct(coach: Coach, input: Input, slug?: string) {
  requireCatalogueTeam(coach);
  const name = text(input.name, 120);
  if (!name) throw new CatalogueError("Give the product a name.");
  const existing = slug ? await Product.findOne({ slug }) : null;
  if (slug && !existing) throw new CatalogueError("Product not found.", 404);
  const newSlug = existing?.slug ?? (await uniqueSlug(Product, name));
  const photos = lines(input.photos).slice(0, 8);
  for (const p of photos) if (!/^https:\/\//i.test(p)) throw new CatalogueError("Photo links must start with https://");
  const fields = {
    name,
    category: slugify(text(input.category, 30)) || "other",
    description: text(input.description, 3000),
    photos,
    badge: text(input.badge, 30),
    variants: parseVariants(input.variants, newSlug),
    published: yes(input.published),
  };
  if (existing) {
    existing.set(fields);
    await existing.save();
    return existing;
  }
  return Product.create({ ...fields, slug: newSlug, position: await Product.countDocuments() });
}

// ---------------------------------------------------------------- promo codes

export async function createPromo(coach: Coach, input: Input) {
  requireCatalogueTeam(coach);
  const code = text(input.code, 30).toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new CatalogueError("Codes are 3–30 letters or numbers.");
  const kind = input.kind === "fixed" ? "fixed" : "percent";
  const value = money(input.value, "The discount");
  if (!value || (kind === "percent" && value > 100)) throw new CatalogueError(kind === "percent" ? "Use 1–100 percent." : "Add the naira amount.");
  if (await PromoCode.exists({ code })) throw new CatalogueError("That code already exists.", 409);
  return PromoCode.create({
    code,
    kind,
    value,
    startsAt: input.startsAt ? lagosDateTime(input.startsAt, "start time") : null,
    endsAt: input.endsAt ? lagosDateTime(input.endsAt, "end time") : null,
    maxUses: Math.floor(money(input.maxUses, "The usage limit")),
  });
}

export async function setPromoActive(coach: Coach, code: string, active: boolean) {
  requireCatalogueTeam(coach);
  const promo = await PromoCode.findOneAndUpdate({ code: code.toUpperCase() }, { $set: { active } }, { new: true });
  if (!promo) throw new CatalogueError("Promo code not found.", 404);
  return promo;
}
