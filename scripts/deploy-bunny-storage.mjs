import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required.`);
  }
  return value;
};

const normalizeBaseUrl = (value) => value.replace(/\/+$/, "");
const trimSlashes = (value) => value.replace(/^\/+|\/+$/g, "");
const ignoredFileNames = new Set([".DS_Store", "Thumbs.db"]);

const contentTypes = new Map([
  [".avif", "image/avif"],
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".otf", "font/otf"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
  [".xml", "application/xml; charset=utf-8"],
]);

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      if (ignoredFileNames.has(entry.name)) return [];

      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) return listFiles(absolutePath);
      if (entry.isFile()) return absolutePath;
      return [];
    })
  );

  return files.flat();
}

function buildUploadUrl({ endpoint, zoneName, destination, relativePath }) {
  const objectPath = [destination, relativePath]
    .filter(Boolean)
    .join("/")
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  return `${endpoint}/${encodeURIComponent(zoneName)}/${objectPath}`;
}

async function uploadFile({ endpoint, zoneName, accessKey, sourceDir, destination, file }) {
  const relativePath = path.relative(sourceDir, file).split(path.sep).join("/");
  const fileStat = await stat(file);
  const extension = path.extname(file).toLowerCase();
  const contentType = contentTypes.get(extension) || "application/octet-stream";
  const uploadUrl = buildUploadUrl({ endpoint, zoneName, destination, relativePath });

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      AccessKey: accessKey,
      "Content-Type": contentType,
      "Content-Length": String(fileStat.size),
    },
    body: createReadStream(file),
    duplex: "half",
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(`Failed to upload ${relativePath}: ${response.status} ${message}`);
  }

  return relativePath;
}

async function purgePullZone() {
  const pullZoneId = process.env.BUNNY_PULL_ZONE_ID?.trim();
  const apiKey = process.env.BUNNY_API_KEY?.trim();
  if (!pullZoneId || !apiKey) return;

  const response = await fetch(
    `https://api.bunny.net/pullzone/${encodeURIComponent(pullZoneId)}/purgeCache`,
    {
      method: "POST",
      headers: {
        AccessKey: apiKey,
      },
    }
  );

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(`Failed to purge pull zone ${pullZoneId}: ${response.status} ${message}`);
  }

  console.log(`Purged Bunny pull zone ${pullZoneId}.`);
}

async function main() {
  const sourceDir = path.resolve(process.env.BUNNY_SOURCE_DIR || "out");
  const endpoint = normalizeBaseUrl(
    process.env.BUNNY_STORAGE_ENDPOINT?.trim() || "https://storage.bunnycdn.com"
  );
  const zoneName = required("BUNNY_STORAGE_ZONE_NAME");
  const accessKey = required("BUNNY_STORAGE_ACCESS_KEY");
  const destination = trimSlashes(process.env.BUNNY_STORAGE_DESTINATION || "");

  const files = await listFiles(sourceDir);
  if (files.length === 0) {
    throw new Error(`No files found in ${sourceDir}.`);
  }

  console.log(`Uploading ${files.length} files from ${sourceDir} to Bunny Storage.`);

  for (const file of files) {
    const relativePath = await uploadFile({
      endpoint,
      zoneName,
      accessKey,
      sourceDir,
      destination,
      file,
    });
    console.log(`Uploaded ${relativePath}`);
  }

  await purgePullZone();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
