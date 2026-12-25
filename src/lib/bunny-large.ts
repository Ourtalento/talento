import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Big Library files on Bunny, uploaded straight from the admin's browser (our
 * server only takes 4.5 MB per request, so they can't pass through it):
 *
 * - Videos go to Bunny Stream, which turns them into streaming video that
 *   plays well on slow data. The browser uploads with TUS, using a
 *   short-lived signature made here, so the Stream key never leaves the server.
 * - PDFs, audiobooks and other files go to Bunny Storage through its
 *   S3-compatible API, with a pre-signed upload link that works for an hour.
 *
 * Optional, for paid files: a second pull zone on the same storage zone with
 * token authentication on (BUNNY_PRIVATE_CDN_BASE_URL and its key,
 * BUNNY_CDN_TOKEN_KEY). Library links then go through it, signed, and stop
 * working after an hour, so a paid file can't be passed around. Pictures keep
 * using the public pull zone. Without them, links are plain CDN links.
 */

const env = (key: string) => process.env[key]?.trim() ?? "";
const UPLOAD_TTL_SECONDS = 60 * 60 * 6;
const LINK_TTL_SECONDS = 60 * 60;

export const STREAM_PREFIX = "bunnystream:";
export const STORAGE_PREFIX = "bunny:";

// ---------------------------------------------------------------- Stream

export function isStreamConfigured() {
  return Boolean(env("BUNNY_STREAM_LIBRARY_ID") && env("BUNNY_STREAM_API_KEY") && env("BUNNY_STREAM_CDN_HOST"));
}

export type StreamTicket = {
  provider: "bunny-stream";
  endpoint: string;
  videoId: string;
  libraryId: string;
  expires: number;
  signature: string;
  publicId: string;
};

/** Creates the video on Bunny Stream and signs its upload. */
export async function createStreamUpload(title: string, now = new Date()): Promise<StreamTicket> {
  const libraryId = env("BUNNY_STREAM_LIBRARY_ID");
  const apiKey = env("BUNNY_STREAM_API_KEY");
  const res = await fetch(`https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`, {
    method: "POST",
    headers: { AccessKey: apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ title: title.slice(0, 200) || "Library video" }),
  });
  const body = (await res.json().catch(() => null)) as { guid?: string } | null;
  if (!res.ok || !body?.guid) throw new Error(`Bunny Stream didn't create the video (${res.status}).`);
  const expires = Math.floor(now.getTime() / 1000) + UPLOAD_TTL_SECONDS;
  const signature = createHash("sha256").update(`${libraryId}${apiKey}${expires}${body.guid}`).digest("hex");
  return {
    provider: "bunny-stream",
    endpoint: "https://video.bunnycdn.com/tusupload",
    videoId: body.guid,
    libraryId,
    expires,
    signature,
    publicId: `${STREAM_PREFIX}${body.guid}`,
  };
}

// ---------------------------------------------------------------- Storage (S3)

export function isS3Configured() {
  return Boolean(env("BUNNY_STORAGE_ZONE_NAME") && env("BUNNY_STORAGE_ACCESS_KEY") && env("BUNNY_S3_REGION") && env("NEXT_PUBLIC_BUNNY_CDN_BASE_URL"));
}

const encodeSegment = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const hmac = (key: Buffer | string, data: string) => createHmac("sha256", key).update(data).digest();
const sha256 = (data: string) => createHash("sha256").update(data).digest("hex");

/** A safe storage path: library/2026/12/abc123-my-book.pdf */
export function libraryPath(fileName: string, now = new Date()) {
  const clean = fileName.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";
  return `library/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomBytes(6).toString("hex")}-${clean}`;
}

/** An AWS Signature V4 pre-signed PUT link to Bunny's S3-compatible storage. */
export function presignStoragePut(path: string, now = new Date()) {
  const region = env("BUNNY_S3_REGION");
  const zone = env("BUNNY_STORAGE_ZONE_NAME");
  const secret = env("BUNNY_STORAGE_ACCESS_KEY");
  const host = `${region}-s3.storage.bunnycdn.com`;
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${region}/s3/aws4_request`;
  const canonicalPath = `/${encodeSegment(zone)}/${path.split("/").map(encodeSegment).join("/")}`;
  const query: [string, string][] = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${zone}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(UPLOAD_TTL_SECONDS)],
    ["X-Amz-SignedHeaders", "host"],
  ];
  const canonicalQuery = query
    .map(([k, v]) => [encodeSegment(k), encodeSegment(v)])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const canonicalRequest = ["PUT", canonicalPath, canonicalQuery, `host:${host}`, "", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${secret}`, date), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", key).update(stringToSign).digest("hex");
  return `https://${host}${canonicalPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

export type StorageTicket = { provider: "bunny-s3"; putUrl: string; publicId: string };

export function createStorageUpload(fileName: string, now = new Date()): StorageTicket {
  const path = libraryPath(fileName, now);
  return { provider: "bunny-s3", putUrl: presignStoragePut(path, now), publicId: `${STORAGE_PREFIX}${path}` };
}

// ---------------------------------------------------------------- links

/** Bunny CDN advanced token: HS256 over the path and expiry, keyed with the pull zone's token key. */
function signCdnUrl(path: string, now = new Date()) {
  const key = env("BUNNY_CDN_TOKEN_KEY");
  const privateBase = env("BUNNY_PRIVATE_CDN_BASE_URL").replace(/\/+$/, "");
  if (!key || !privateBase) return `${env("NEXT_PUBLIC_BUNNY_CDN_BASE_URL").replace(/\/+$/, "")}${path}`;
  const base = privateBase;
  const expires = Math.floor(now.getTime() / 1000) + LINK_TTL_SECONDS;
  const token = createHmac("sha256", key).update(`${path}${expires}`).digest("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${base}${path}?token=HS256-${token}&expires=${expires}`;
}

/** A link to a Bunny-hosted Library file, or null when the id isn't a Bunny one. */
export function bunnyFileLink(publicId: string, now = new Date()) {
  if (publicId.startsWith(STREAM_PREFIX)) {
    const host = env("BUNNY_STREAM_CDN_HOST").replace(/^https?:\/\//, "").replace(/\/+$/, "");
    return `https://${host}/${publicId.slice(STREAM_PREFIX.length)}/playlist.m3u8`;
  }
  if (publicId.startsWith(STORAGE_PREFIX)) {
    const path = `/${publicId.slice(STORAGE_PREFIX.length).split("/").map(encodeSegment).join("/")}`;
    return signCdnUrl(path, now);
  }
  return null;
}

/** The picture Bunny Stream makes for a video, for a ready-made thumbnail. */
export function streamThumbnail(publicId: string) {
  if (!publicId.startsWith(STREAM_PREFIX)) return "";
  const host = env("BUNNY_STREAM_CDN_HOST").replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return `https://${host}/${publicId.slice(STREAM_PREFIX.length)}/thumbnail.jpg`;
}

// ---------------------------------------------------------------- Stream status

export type StreamReadiness =
  | { state: "ready"; mp4Url: string | null }
  | { state: "processing"; progress: number }
  | { state: "failed" }
  | { state: "unknown" };

/**
 * Whether a Bunny Stream video can play yet. Bunny takes a few minutes to
 * prepare a new upload, and until it's done the player shows 0:00. Also hands
 * back an MP4 link the app can fall back to if streaming fails (it works only
 * when "MP4 fallback" is on in the Stream library). "unknown" when Bunny
 * can't be asked; the link is handed out anyway.
 */
export async function streamReadiness(publicId: string): Promise<StreamReadiness> {
  if (!publicId.startsWith(STREAM_PREFIX) || !isStreamConfigured()) return { state: "unknown" };
  const guid = publicId.slice(STREAM_PREFIX.length);
  try {
    const res = await fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(env("BUNNY_STREAM_LIBRARY_ID"))}/videos/${encodeURIComponent(guid)}`,
      { headers: { AccessKey: env("BUNNY_STREAM_API_KEY"), Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) {
      console.error("Bunny Stream status check failed", guid, res.status);
      return res.status === 404 ? { state: "failed" } : { state: "unknown" };
    }
    const video = (await res.json()) as { status?: number; encodeProgress?: number; availableResolutions?: string | null };
    const resolutions = String(video.availableResolutions ?? "")
      .split(",")
      .map((r) => parseInt(r, 10))
      .filter((n) => Number.isFinite(n) && n > 0)
      .sort((a, b) => a - b);
    // 0 created, 1 uploaded, 2 processing, 3 transcoding, 4 finished, 5 error, 6 upload failed, 7–8 ready to stream.
    const status = video.status ?? -1;
    if (status === 5 || status === 6) return { state: "failed" };
    if (status === 4 || status === 7 || status === 8 || (status === 3 && resolutions.length)) {
      const host = env("BUNNY_STREAM_CDN_HOST").replace(/^https?:\/\//, "").replace(/\/+$/, "");
      // MP4 fallback files go up to 720p.
      const mp4 = resolutions.filter((r) => r <= 720).pop();
      return { state: "ready", mp4Url: mp4 ? `https://${host}/${guid}/play_${mp4}p.mp4` : null };
    }
    return { state: "processing", progress: Math.max(0, Math.min(100, Math.round(video.encodeProgress ?? 0))) };
  } catch (error) {
    console.error("Bunny Stream status check failed", guid, error);
    return { state: "unknown" };
  }
}
