import { STORAGE_PREFIX, STREAM_PREFIX, bunnyFileLink, isStreamConfigured } from "./bunny-large";
import { fileFormat, fileLink } from "./catalogue/library";

/**
 * "Check playback" for the admin Library: tries each of an item's files the
 * way the app would, from the live server (which holds the Bunny keys), and
 * says in plain words where it breaks. Nothing is changed.
 */

type FileLike = { publicId?: string; url?: string; name?: string; resourceType?: string };
type Check = { label: string; ok: boolean; detail: string };
export type MediaReport = { part: string; name: string; where: string; format: string; checks: Check[]; verdict: string; ok: boolean };

const env = (key: string) => process.env[key]?.trim() ?? "";
const host = (value: string) => value.replace(/^https?:\/\//, "").replace(/\/+$/, "");
const REFERER = "https://www.ourtalento.com/";

/** Asks for the first bytes only, then lets go of the body. */
async function probe(url: string, headers: Record<string, string> = {}) {
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-1023", ...headers }, cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(8000) });
    const type = res.headers.get("content-type") ?? "";
    const range = res.headers.get("content-range") ?? "";
    const size = Number(range.split("/")[1]) || Number(res.headers.get("content-length")) || 0;
    const head = res.ok ? (await res.text().catch(() => "")).slice(0, 200) : "";
    res.body?.cancel().catch(() => undefined);
    return { status: res.status, type, size, head };
  } catch (error) {
    return { status: 0, type: "", size: 0, head: "", error: (error as Error).name === "TimeoutError" ? "no answer in 8 seconds" : (error as Error).message };
  }
}

const mb = (bytes: number) => (bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : "size unknown");
const answer = (p: Awaited<ReturnType<typeof probe>>) =>
  p.status ? `HTTP ${p.status}${p.type ? `, ${p.type}` : ""}${p.size ? `, ${mb(p.size)}` : ""}` : `Couldn’t connect (${"error" in p ? p.error : "no answer"})`;

const STREAM_STATUS: Record<number, string> = {
  0: "created, nothing uploaded yet",
  1: "uploaded, waiting to be processed",
  2: "processing",
  3: "transcoding",
  4: "finished",
  5: "failed while processing",
  6: "upload failed",
  7: "ready (JIT)",
  8: "ready (premium encoding)",
};

async function checkStream(guid: string): Promise<{ checks: Check[]; verdict: string; ok: boolean }> {
  const checks: Check[] = [];
  if (!isStreamConfigured()) {
    return { checks, verdict: "Bunny Stream isn’t set up on the server (its library id, key or host is missing in Vercel).", ok: false };
  }
  const cdn = host(env("BUNNY_STREAM_CDN_HOST"));
  let video: { status?: number; encodeProgress?: number; availableResolutions?: string | null; length?: number; width?: number; height?: number } | null = null;
  try {
    const res = await fetch(`https://video.bunnycdn.com/library/${encodeURIComponent(env("BUNNY_STREAM_LIBRARY_ID"))}/videos/${encodeURIComponent(guid)}`, {
      headers: { AccessKey: env("BUNNY_STREAM_API_KEY"), Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401 || res.status === 403) {
      checks.push({ label: "Bunny Stream API", ok: false, detail: `HTTP ${res.status}: the Stream API key in Vercel is wrong or belongs to another library.` });
      return { checks, verdict: "The server can’t talk to Bunny Stream: check BUNNY_STREAM_API_KEY and BUNNY_STREAM_LIBRARY_ID in Vercel.", ok: false };
    }
    if (res.status === 404) {
      checks.push({ label: "Bunny Stream API", ok: false, detail: "HTTP 404: Bunny has no video with this id in this library." });
      return { checks, verdict: "The video isn’t in Bunny Stream (deleted, or uploaded to another library). Upload it again.", ok: false };
    }
    video = res.ok ? await res.json() : null;
    checks.push({ label: "Bunny Stream API", ok: res.ok, detail: res.ok ? "Answers" : `HTTP ${res.status}` });
  } catch (error) {
    checks.push({ label: "Bunny Stream API", ok: false, detail: (error as Error).message });
  }
  if (video) {
    const s = video.status ?? -1;
    const resolutions = String(video.availableResolutions ?? "") || "none yet";
    checks.push({
      label: "Video status",
      ok: [3, 4, 7, 8].includes(s),
      detail: `${STREAM_STATUS[s] ?? `status ${s}`}${s === 2 || s === 3 ? ` (${Math.round(video.encodeProgress ?? 0)}%)` : ""}; ${Math.round(video.length ?? 0)} s; resolutions: ${resolutions}`,
    });
    if (s === 0 || s === 6) return { checks, verdict: "The upload never reached Bunny. Upload the video again and keep the page open until it says done.", ok: false };
    if (s === 5) return { checks, verdict: "Bunny couldn’t process this video file. Try exporting it as an MP4 (H.264) and upload again.", ok: false };
    if (s === 1 || s === 2) return { checks, verdict: "Bunny is still preparing the video. Wait a few minutes and check again.", ok: false };
  }

  const playlist = `https://${cdn}/${guid}/playlist.m3u8`;
  const bare = await probe(playlist);
  const withReferer = await probe(playlist, { Referer: REFERER });
  checks.push({ label: "Stream link, no referrer", ok: bare.status >= 200 && bare.status < 300, detail: answer(bare) });
  checks.push({ label: "Stream link, from ourtalento.com", ok: withReferer.status >= 200 && withReferer.status < 300, detail: answer(withReferer) });

  const resolutions = String(video?.availableResolutions ?? "")
    .split(",")
    .map((r) => parseInt(r, 10))
    .filter((n) => n > 0 && n <= 720)
    .sort((a, b) => a - b);
  let mp4Ok = false;
  if (resolutions.length) {
    const mp4 = await probe(`https://${cdn}/${guid}/play_${resolutions.pop()}p.mp4`, { Referer: REFERER });
    mp4Ok = mp4.status >= 200 && mp4.status < 300;
    checks.push({ label: "MP4 copy", ok: mp4Ok, detail: mp4Ok ? answer(mp4) : `${answer(mp4)}. Turn on “MP4 fallback” in the Stream library to have one.` });
  }

  const streamOk = withReferer.status >= 200 && withReferer.status < 300;
  if (streamOk) return { checks, verdict: "Bunny serves this video fine. If it still won’t play, send the error shown in the app.", ok: true };
  if (withReferer.status === 403 || bare.status === 403) {
    return {
      checks,
      verdict:
        "Bunny refuses the video link (403). In Bunny → Stream → this library → Security: turn off “Enable token authentication” and “Block direct URL file access”, or add ourtalento.com to the allowed referrers.",
      ok: false,
    };
  }
  if (withReferer.status === 404) return { checks, verdict: "The video link doesn’t exist on the Stream CDN. Check BUNNY_STREAM_CDN_HOST in Vercel matches this library’s CDN hostname.", ok: false };
  if (!withReferer.status) return { checks, verdict: `The Stream CDN host doesn’t answer: check BUNNY_STREAM_CDN_HOST in Vercel.`, ok: false };
  return { checks, verdict: mp4Ok ? "Streaming fails but the MP4 copy works, so the app should fall back to it." : `The video link fails (${answer(withReferer)}).`, ok: mp4Ok };
}

async function checkStorage(publicId: string): Promise<{ checks: Check[]; verdict: string; ok: boolean }> {
  const checks: Check[] = [];
  const path = publicId.slice(STORAGE_PREFIX.length);
  const zone = env("BUNNY_STORAGE_ZONE_NAME");
  const endpoint = host(env("BUNNY_STORAGE_ENDPOINT") || "storage.bunnycdn.com");
  let exists: boolean | null = null;
  if (zone && env("BUNNY_STORAGE_ACCESS_KEY")) {
    const stored = await probe(`https://${endpoint}/${encodeURIComponent(zone)}/${path.split("/").map(encodeURIComponent).join("/")}`, {
      AccessKey: env("BUNNY_STORAGE_ACCESS_KEY"),
    });
    exists = stored.status >= 200 && stored.status < 300 ? true : stored.status === 404 ? false : null;
    checks.push({
      label: "File in Bunny Storage",
      ok: exists === true,
      detail: exists === true ? `Found (${mb(stored.size)})` : exists === false ? "Not found: the upload never finished" : answer(stored),
    });
  }
  if (exists === false) {
    return { checks, verdict: "The file isn’t in Bunny Storage, so the upload didn’t finish. Upload it again and wait until the page says it’s done before saving.", ok: false };
  }

  const link = bunnyFileLink(publicId) ?? "";
  const signed = link.includes("token=");
  const res = await probe(link);
  const fine = res.status >= 200 && res.status < 300;
  checks.push({ label: signed ? "Signed CDN link" : "CDN link", ok: fine, detail: answer(res) });
  if (fine) {
    if (/text\/html/i.test(res.type)) return { checks, verdict: "The link answers with a web page, not the file. Check the pull zone in Bunny points at this storage zone.", ok: false };
    return { checks, verdict: "Bunny serves this file fine. If it still won’t play, send the error shown in the app.", ok: true };
  }
  if (res.status === 403) {
    return {
      checks,
      verdict: signed
        ? "Bunny refuses the signed link (403): BUNNY_CDN_TOKEN_KEY in Vercel doesn’t match the pull zone’s token key, or BUNNY_PRIVATE_CDN_BASE_URL points at the wrong pull zone. Copy the key from Bunny → the private pull zone → Security → Token authentication."
        : "Bunny refuses the link (403): the pull zone has token authentication on, but the server has no BUNNY_CDN_TOKEN_KEY / BUNNY_PRIVATE_CDN_BASE_URL.",
      ok: false,
    };
  }
  if (res.status === 404) return { checks, verdict: "The CDN can’t find the file. Check the pull zone is linked to the storage zone the file is in.", ok: false };
  if (!res.status) return { checks, verdict: "The CDN doesn’t answer: check the pull zone address in Vercel.", ok: false };
  return { checks, verdict: `The file link fails (${answer(res)}).`, ok: false };
}

async function checkOther(file: FileLike): Promise<{ checks: Check[]; verdict: string; ok: boolean }> {
  const link = fileLink(file);
  if (!link) return { checks: [], verdict: "No file is attached.", ok: false };
  const res = await probe(link);
  const fine = res.status >= 200 && res.status < 300;
  return { checks: [{ label: "Link", ok: fine, detail: answer(res) }], verdict: fine ? "The file answers fine." : `The file link fails (${answer(res)}).`, ok: fine };
}

export async function checkFile(part: string, file: FileLike | undefined | null): Promise<MediaReport | null> {
  if (!file || (!file.publicId && !file.url)) return null;
  const id = file.publicId ?? "";
  const where = id.startsWith(STREAM_PREFIX) ? "Bunny Stream" : id.startsWith(STORAGE_PREFIX) ? "Bunny Storage" : id ? "Cloudinary" : "Web link";
  const result = id.startsWith(STREAM_PREFIX)
    ? await checkStream(id.slice(STREAM_PREFIX.length))
    : id.startsWith(STORAGE_PREFIX)
      ? await checkStorage(id)
      : await checkOther(file);
  return { part, name: file.name || id.split("/").pop() || file.url || "", where, format: fileFormat(file), ...result };
}

type ItemFiles = { file?: FileLike; audio?: FileLike; lessons?: { title?: string; file?: FileLike }[] };

export async function checkItemPlayback(item: ItemFiles) {
  const jobs = [
    checkFile("Main file", item.file),
    checkFile("Audio version", item.audio),
    ...(item.lessons ?? []).slice(0, 30).map((l, i) => checkFile(`Lesson ${i + 1}${l.title ? `: ${l.title}` : ""}`, l.file)),
  ];
  return (await Promise.all(jobs)).filter((r): r is MediaReport => r !== null);
}
