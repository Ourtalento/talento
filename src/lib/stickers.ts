import { Types } from "mongoose";
import { AppApiError } from "./app-auth";
import { cloudinary } from "./cloudinary";
import { getSiteUrl } from "./subscriptions";
import { Message } from "../models/Message";
import { StickerPack } from "../models/StickerPack";
import { UserSticker } from "../models/UserSticker";

/** Chat stickers: the published packs, and each person's own saved ones. */

export const MAX_OWN_STICKERS = 200;
export const USER_STICKER_FOLDER = "ourtalento/stickers/users";

/** The Ourtalento pack everyone has: original drawings, in public/stickers/default. */
export const DEFAULT_STICKERS = [
  { slug: "oya-lets-go", label: "Oya let's go!", tags: ["let's go", "excited", "🔥"] },
  { slug: "well-done-o", label: "Well done o!", tags: ["well done", "👍", "congrats"] },
  { slug: "proud-of-you", label: "Proud of you", tags: ["proud", "❤️", "love"] },
  { slug: "we-move", label: "We move!", tags: ["keep going", "💪"] },
  { slug: "i-don-finish-am", label: "I don finish am!", tags: ["done", "finished", "✅"] },
  { slug: "showing-up", label: "Showing up", tags: ["hello", "hi", "👋"] },
  { slug: "monday-commit", label: "Monday commit", tags: ["commit", "monday", "goal"] },
  { slug: "e-go-better", label: "E go better", tags: ["comfort", "hug", "❤️"] },
  { slug: "no-shaking", label: "No shaking", tags: ["calm", "cool", "😎"] },
  { slug: "abeg", label: "Abeg", tags: ["please", "🙏"] },
  { slug: "thank-you", label: "Thank you!", tags: ["thanks", "🙏", "❤️"] },
  { slug: "correct", label: "Correct!", tags: ["yes", "right", "😉"] },
  { slug: "chai", label: "Chai!", tags: ["wow", "shock", "😱"] },
  { slug: "omo", label: "Omo!", tags: ["wow", "😮"] },
  { slug: "god-when", label: "God when?", tags: ["wish", "when", "🙏"] },
  { slug: "small-small", label: "Small small", tags: ["slowly", "progress"] },
  { slug: "sharp-sharp", label: "Sharp sharp", tags: ["quick", "fast", "⚡"] },
  { slug: "im-on-it", label: "I'm on it", tags: ["working", "busy", "💻"] },
  { slug: "rest-small", label: "Rest small", tags: ["rest", "tired", "😴"] },
  { slug: "big-win", label: "Big win!", tags: ["win", "trophy", "🏆"] },
];

/** Creates the default pack the first time stickers are asked for. */
export async function ensureDefaultPack() {
  if (await StickerPack.exists({ slug: "ourtalento" })) return;
  await StickerPack.updateOne(
    { slug: "ourtalento" },
    {
      $setOnInsert: {
        name: "Ourtalento",
        slug: "ourtalento",
        isDefault: true,
        published: true,
        order: 0,
        stickers: DEFAULT_STICKERS.map((s) => ({ url: `/stickers/default/${s.slug}.webp`, label: s.label, tags: s.tags })),
      },
    },
    { upsert: true }
  );
}

type PackLean = { _id: Types.ObjectId; name: string; slug: string; isDefault?: boolean; stickers: { _id: Types.ObjectId; url: string; label?: string; tags?: string[] }[] };

/** Pack sticker files can live on our own site (the default pack); make their links absolute. */
export function absoluteStickerUrl(url: string) {
  return url.startsWith("/") ? `${getSiteUrl()}${url}` : url;
}

export async function stickerLibrary(userId: string) {
  await ensureDefaultPack();
  const [packs, mine] = await Promise.all([
    StickerPack.find({ published: true }).sort({ isDefault: -1, order: 1, createdAt: 1 }).lean<PackLean[]>(),
    UserSticker.find({ userId }).sort({ createdAt: -1 }).limit(MAX_OWN_STICKERS).lean<{ _id: Types.ObjectId; url: string }[]>(),
  ]);
  return {
    packs: packs.map((p) => ({
      id: String(p._id),
      name: p.name,
      isDefault: Boolean(p.isDefault),
      stickers: p.stickers.map((s) => ({ id: String(s._id), url: absoluteStickerUrl(s.url), label: s.label ?? "", tags: s.tags ?? [] })),
    })),
    mine: mine.map((s) => ({ id: String(s._id), url: s.url })),
  };
}

/**
 * Saves a sticker to "My stickers": one seen in a chat or a pack, or a photo
 * they just uploaded to their own sticker folder. Nothing else can be saved.
 */
export async function saveSticker(userId: string, input: { url?: unknown; publicId?: unknown }) {
  const url = String(input.url ?? "").trim();
  const publicId = String(input.publicId ?? "").trim();
  // Local test sites serve stickers over plain http; production is always https.
  const localHttp = process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url);
  if (!(/^https:\/\/\S+$/.test(url) || localHttp) || url.length > 500) throw new AppApiError("That sticker can’t be saved.");

  const ownUpload = publicId.startsWith(`${USER_STICKER_FOLDER}/${userId}/`) && !publicId.includes("..") && url.startsWith("https://res.cloudinary.com/") && url.includes(publicId);
  if (!ownUpload) {
    const known =
      (await Message.exists({ "sticker.url": url, deletedAt: null })) ||
      (await StickerPack.exists({ published: true, "stickers.url": { $in: [url, url.replace(getSiteUrl(), "")] } }));
    if (!known) throw new AppApiError("That sticker can’t be saved.");
  }
  if ((await UserSticker.countDocuments({ userId })) >= MAX_OWN_STICKERS) {
    throw new AppApiError(`You can keep up to ${MAX_OWN_STICKERS} stickers. Remove some first.`);
  }
  const saved = await UserSticker.findOneAndUpdate(
    { userId, url },
    { $setOnInsert: { userId, url, publicId: ownUpload ? publicId : "" } },
    { upsert: true, new: true }
  );
  return { id: String(saved._id), url: saved.url as string };
}

export async function removeSticker(userId: string, id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppApiError("Sticker not found.", 404);
  const removed = await UserSticker.findOneAndDelete({ _id: id, userId });
  if (!removed) throw new AppApiError("Sticker not found.", 404);
}

/** A one-time signature to upload a photo that becomes their own sticker. */
export function signStickerUpload(userId: string, now = new Date()) {
  const timestamp = Math.floor(now.getTime() / 1000);
  const params = { folder: `${USER_STICKER_FOLDER}/${userId}`, timestamp };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET ?? "");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    fields: { ...params, api_key: process.env.CLOUDINARY_API_KEY ?? "", signature },
  };
}

// ── Admin ────────────────────────────────────────────────────────────────

export type AdminStickerPack = {
  id: string;
  name: string;
  slug: string;
  isDefault: boolean;
  published: boolean;
  stickers: { id: string; url: string; label: string; tags: string[] }[];
  sent: number;
};

export class StickerError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const MAX_PACK_STICKERS = 60;

export async function listStickerPacks(): Promise<AdminStickerPack[]> {
  await ensureDefaultPack();
  const packs = await StickerPack.find({}).sort({ isDefault: -1, order: 1, createdAt: 1 }).lean<(PackLean & { published?: boolean })[]>();
  const counts = await Message.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: { kind: "sticker", "sticker.packId": { $in: packs.map((p) => p._id) } } },
    { $group: { _id: "$sticker.packId", n: { $sum: 1 } } },
  ]);
  const sent = new Map(counts.map((c) => [String(c._id), c.n]));
  return packs.map((p) => ({
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    isDefault: Boolean(p.isDefault),
    published: Boolean(p.published),
    stickers: p.stickers.map((s) => ({ id: String(s._id), url: absoluteStickerUrl(s.url), label: s.label ?? "", tags: s.tags ?? [] })),
    sent: sent.get(String(p._id)) ?? 0,
  }));
}

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "pack";

export async function createStickerPack(input: { name?: unknown }) {
  const name = String(input.name ?? "").trim().slice(0, 40);
  if (!name) throw new StickerError("Give the pack a name.");
  let slug = slugify(name);
  if (await StickerPack.exists({ slug })) slug = `${slug}-${Date.now().toString(36)}`;
  const order = (await StickerPack.countDocuments({})) + 1;
  await StickerPack.create({ name, slug, published: false, order, stickers: [] });
}

/** Rename, publish or hide a pack, or add or remove one sticker. */
export async function updateStickerPack(
  id: string,
  input: { name?: unknown; published?: unknown; addSticker?: { url?: unknown; label?: unknown; tags?: unknown }; removeStickerId?: unknown }
) {
  if (!Types.ObjectId.isValid(id)) throw new StickerError("Pack not found.", 404);
  const pack = await StickerPack.findById(id);
  if (!pack) throw new StickerError("Pack not found.", 404);
  if (typeof input.name === "string" && input.name.trim()) pack.name = input.name.trim().slice(0, 40);
  if (typeof input.published === "boolean") {
    if (input.published && pack.stickers.length === 0) throw new StickerError("Add at least one sticker before publishing.");
    pack.published = input.published;
  }
  if (input.addSticker) {
    const url = String(input.addSticker.url ?? "").trim();
    if (!/^https:\/\/\S+$/.test(url)) throw new StickerError("Upload the sticker picture first.");
    if (pack.stickers.length >= MAX_PACK_STICKERS) throw new StickerError(`A pack holds up to ${MAX_PACK_STICKERS} stickers.`);
    const tags = String(input.addSticker.tags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
    pack.stickers.push({ url, label: String(input.addSticker.label ?? "").trim().slice(0, 40), tags });
  }
  if (typeof input.removeStickerId === "string") {
    pack.stickers.pull({ _id: input.removeStickerId });
    if (pack.stickers.length === 0) pack.published = false;
  }
  await pack.save();
}

export async function deleteStickerPack(id: string) {
  if (!Types.ObjectId.isValid(id)) throw new StickerError("Pack not found.", 404);
  const pack = await StickerPack.findById(id);
  if (!pack) throw new StickerError("Pack not found.", 404);
  if (pack.isDefault) throw new StickerError("The Ourtalento pack can be hidden but not deleted.");
  await pack.deleteOne();
}
