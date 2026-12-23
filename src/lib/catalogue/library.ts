import { Types } from "mongoose";
import { bunnyFileLink, createStorageUpload, createStreamUpload, isS3Configured, isStreamConfigured } from "../bunny-large";
import { cloudinary } from "../cloudinary";
import { CatalogueError, naira } from "./common";
import { Entitlement } from "../../models/Entitlement";
import { LibraryItem } from "../../models/LibraryItem";

const LINK_TTL_SECONDS = 60 * 60;
export const LIBRARY_FOLDER = "ourtalento/library";

/** A Library upload's id: Cloudinary (ourtalento/library/…), Bunny Stream (bunnystream:<guid>) or Bunny Storage (bunny:library/…). */
export function isLibraryFileId(id: string) {
  if (id.includes("..")) return false;
  return id.startsWith(`${LIBRARY_FOLDER}/`) || /^bunnystream:[0-9a-f-]{36}$/i.test(id) || /^bunny:library\/[a-z0-9./-]+$/.test(id);
}

type FileLike = { publicId?: string | null; resourceType?: string | null; url?: string | null; name?: string | null };

export type LibraryItemLike = {
  _id: Types.ObjectId | string;
  slug: string;
  type: string;
  title: string;
  author?: string | null;
  description?: string | null;
  coverUrl?: string | null;
  tags?: string[] | null;
  pages?: number | null;
  minutes?: number | null;
  whatYouGet?: string[] | null;
  file?: FileLike | null;
  /** Optional audio version of a book, so it can be listened to as well as read. */
  audio?: FileLike | null;
  lessons?: { key: string; title: string; minutes?: number | null; summary?: string | null; file?: FileLike | null }[] | null;
  access: string;
  priceNgn?: number | null;
  pricePoints?: number | null;
  published?: boolean | null;
};

export type LibraryViewer = { id: string; member: boolean; team: boolean };

const hasFile = (file?: FileLike | null) => Boolean(file?.publicId || file?.url);

/** Can this person open the item? Free: everyone. Members: Growth Circle. Paid: bought or gifted. */
export function canOpen(item: LibraryItemLike, viewer: LibraryViewer, owned: boolean) {
  if (viewer.team || item.access === "free") return true;
  if (item.access === "members") return viewer.member || owned;
  return owned;
}

export async function ownedItemIds(userId: string) {
  const rows = await Entitlement.find({ userId, revokedAt: null }, { itemId: 1 }).lean<{ itemId: unknown }[]>();
  return new Set(rows.map((r) => String(r.itemId)));
}

export function toAppLibraryItem(item: LibraryItemLike, viewer: LibraryViewer, owned: boolean) {
  const open = canOpen(item, viewer, owned);
  return {
    id: item.slug,
    type: item.type as "ebook" | "audiobook" | "template" | "video" | "course",
    title: item.title,
    author: item.author ?? "",
    description: item.description ?? "",
    coverUrl: item.coverUrl ?? "",
    tags: item.tags ?? [],
    pages: item.pages ?? 0,
    minutes: item.minutes ?? 0,
    whatYouGet: item.whatYouGet ?? [],
    access: item.access as "free" | "members" | "paid",
    priceNgn: item.priceNgn ?? 0,
    formatted: naira(item.priceNgn ?? 0),
    pricePoints: item.pricePoints ?? 0,
    owned,
    locked: !open,
    hasFile: hasFile(item.file),
    hasAudio: hasFile(item.audio),
    lessons: (item.lessons ?? []).map((l) => ({
      id: l.key,
      title: l.title,
      minutes: l.minutes ?? 0,
      summary: l.summary ?? "",
      hasFile: hasFile(l.file),
    })),
  };
}

export type AppLibraryItem = ReturnType<typeof toAppLibraryItem>;

export async function findPublishedItem(slug: string) {
  const item = await LibraryItem.findOne({ slug: slug.toLowerCase(), published: true }).lean<LibraryItemLike>();
  if (!item) throw new CatalogueError("Not found in the Library.", 404);
  return item;
}

/** A link to the file that works for the next hour. Files hosted elsewhere come back as they are. */
/** Whether a file can play in the app's video player (else it opens in the browser). */
export function isPlayableVideo(file: FileLike) {
  // resourceType defaults to "video", so it only counts for uploaded files.
  if (file.publicId) return file.resourceType === "video";
  return /\.(mp4|m4v|mov|m3u8)(\?|$)/i.test(file.url ?? "");
}

const AUDIO = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i;

/**
 * How the app should show a file: "pdf" in its reader, "audio" in its player,
 * "video" in its video player, anything else ("file") in the browser.
 */
export function fileFormat(file: FileLike): "pdf" | "audio" | "video" | "file" {
  const path = (file.name || file.url || file.publicId || "").split("?")[0];
  if (/\.pdf$/i.test(path)) return "pdf";
  if (AUDIO.test(path)) return "audio";
  if (isPlayableVideo(file)) return "video";
  return "file";
}

export function fileLink(file: FileLike) {
  // Bunny Stream videos and Bunny Storage files.
  const bunny = file.publicId ? bunnyFileLink(file.publicId) : null;
  if (bunny) return bunny;
  if (file.publicId) {
    return cloudinary.url(file.publicId, {
      type: "authenticated",
      resource_type: file.resourceType === "image" || file.resourceType === "video" ? file.resourceType : "raw",
      sign_url: true,
      secure: true,
      expires_at: Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS,
    });
  }
  return file.url ?? "";
}

/**
 * How the portal uploads one Library file, straight from the browser: videos
 * to Bunny Stream and other files to Bunny Storage when those are set up,
 * else to Cloudinary's private storage.
 */
export async function libraryUploadTicket(input: { name?: unknown; type?: unknown }, now = new Date()) {
  const name = String(input.name ?? "file").slice(0, 200);
  const isVideo = String(input.type ?? "").startsWith("video/");
  if (isVideo && isStreamConfigured()) return createStreamUpload(name.replace(/\.[a-z0-9]+$/i, ""), now);
  if (!isVideo && isS3Configured()) return createStorageUpload(name, now);
  return { provider: "cloudinary" as const, ...signLibraryUpload(now) };
}

/** Signature for the coach portal to upload a Library file straight to private storage. */
export function signLibraryUpload(now = new Date()) {
  const timestamp = Math.floor(now.getTime() / 1000);
  const params = { folder: LIBRARY_FOLDER, timestamp, type: "authenticated" };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET ?? "");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/auto/upload`,
    fields: { ...params, api_key: process.env.CLOUDINARY_API_KEY ?? "", signature },
  };
}
