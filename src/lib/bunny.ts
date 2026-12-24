import { isS3Configured, presignStoragePut } from "./bunny-large";

const DEFAULT_STORAGE_ENDPOINT = "https://storage.bunnycdn.com";

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

function normalizeBaseUrl(url: string) {
  return url.replace(/\/+$/, "");
}

function sanitizeSegment(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

function getExtension(fileName: string, fallback: string) {
  const extension = fileName.split(".").pop()?.toLowerCase();
  if (!extension || extension === fileName.toLowerCase()) return fallback;
  return extension.replace(/[^a-z0-9]/g, "") || fallback;
}

export function buildBunnyObjectPath({
  folder,
  originalName,
  fallbackExtension,
}: {
  folder: string;
  originalName: string;
  fallbackExtension: string;
}) {
  const extension = getExtension(originalName, fallbackExtension);
  const baseName = sanitizeSegment(originalName.replace(/\.[^.]+$/, "")) || "file";
  return `${folder}/${Date.now()}-${baseName}.${extension}`;
}

export class BunnyUploadError extends Error {}

export async function uploadFileToBunny({
  file,
  path,
}: {
  file: File;
  path: string;
}) {
  const storageZoneName = requiredEnv("BUNNY_STORAGE_ZONE_NAME");
  const accessKey = requiredEnv("BUNNY_STORAGE_ACCESS_KEY");
  const storageEndpoint = normalizeBaseUrl(
    process.env.BUNNY_STORAGE_ENDPOINT?.trim() || DEFAULT_STORAGE_ENDPOINT
  );
  const cdnBaseUrl = normalizeBaseUrl(requiredEnv("NEXT_PUBLIC_BUNNY_CDN_BASE_URL"));

  const body = Buffer.from(await file.arrayBuffer());
  // With BUNNY_S3_REGION set, the zone takes S3-signed uploads (the same way
  // Library files go up); otherwise Bunny's own storage API with the AccessKey.
  const response = isS3Configured()
    ? await fetch(presignStoragePut(path), { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body })
    : await fetch(
        `${storageEndpoint}/${encodeURIComponent(storageZoneName)}/${path.split("/").map(encodeURIComponent).join("/")}`,
        { method: "PUT", headers: { AccessKey: accessKey, "Content-Type": "application/octet-stream" }, body }
      );

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
    // The raw reply is for the logs; people see a plain message.
    throw new BunnyUploadError(`Bunny storage refused the upload (${response.status}${detail ? `: ${detail}` : ""}).`);
  }

  return `${cdnBaseUrl}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}
