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

  const uploadUrl = `${storageEndpoint}/${encodeURIComponent(storageZoneName)}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      AccessKey: accessKey,
      "Content-Type": "application/octet-stream",
    },
    body: Buffer.from(await file.arrayBuffer()),
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(message || "Bunny file upload failed.");
  }

  return `${cdnBaseUrl}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}
