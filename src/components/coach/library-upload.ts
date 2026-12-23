"use client";

/**
 * Uploads one Library file straight from the browser to wherever the server
 * says: Bunny Stream (videos, by TUS in chunks), Bunny Storage (a pre-signed
 * PUT), or Cloudinary. Returns what the Library form saves.
 */

type Ticket =
  | { provider: "bunny-stream"; endpoint: string; videoId: string; libraryId: string; expires: number; signature: string; publicId: string }
  | { provider: "bunny-s3"; putUrl: string; publicId: string }
  | { provider: "cloudinary"; uploadUrl: string; fields: Record<string, string | number> };

export type UploadedFile = { publicId: string; resourceType: string; name: string };

const CHUNK = 32 * 1024 * 1024;
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));

async function getTicket(file: File): Promise<Ticket> {
  const res = await fetch("/api/coach/catalogue/library/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, type: file.type }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message ?? "Couldn’t start the upload.");
  return json.data as Ticket;
}

async function tusUpload(ticket: Extract<Ticket, { provider: "bunny-stream" }>, file: File, onProgress?: (pct: number) => void) {
  const auth = {
    AuthorizationSignature: ticket.signature,
    AuthorizationExpire: String(ticket.expires),
    VideoId: ticket.videoId,
    LibraryId: ticket.libraryId,
  };
  const created = await fetch(ticket.endpoint, {
    method: "POST",
    headers: {
      ...auth,
      "Tus-Resumable": "1.0.0",
      "Upload-Length": String(file.size),
      "Upload-Metadata": `filetype ${b64(file.type || "video/mp4")},title ${b64(file.name)}`,
    },
  });
  const location = created.headers.get("Location");
  if (!created.ok || !location) throw new Error(`Bunny Stream refused the upload (${created.status}).`);
  const url = new URL(location, ticket.endpoint).toString();

  let offset = 0;
  while (offset < file.size) {
    const chunk = file.slice(offset, offset + CHUNK);
    const res = await fetch(url, {
      method: "PATCH",
      headers: { ...auth, "Tus-Resumable": "1.0.0", "Upload-Offset": String(offset), "Content-Type": "application/offset+octet-stream" },
      body: chunk,
    });
    if (!res.ok) throw new Error(`The video upload stopped (${res.status}). Try again.`);
    offset = Number(res.headers.get("Upload-Offset") ?? offset + chunk.size);
    onProgress?.(Math.round((offset / file.size) * 100));
  }
}

export async function uploadLibraryFile(file: File, defaultResourceType: string, onProgress?: (pct: number) => void): Promise<UploadedFile> {
  const ticket = await getTicket(file);

  if (ticket.provider === "bunny-stream") {
    await tusUpload(ticket, file, onProgress);
    return { publicId: ticket.publicId, resourceType: "video", name: file.name };
  }

  if (ticket.provider === "bunny-s3") {
    const res = await fetch(ticket.putUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
    if (!res.ok) throw new Error(`Bunny Storage refused the upload (${res.status}).`);
    onProgress?.(100);
    return { publicId: ticket.publicId, resourceType: file.type.startsWith("image/") ? "image" : "raw", name: file.name };
  }

  const form = new FormData();
  for (const [k, v] of Object.entries(ticket.fields)) form.append(k, String(v));
  form.append("file", file);
  const response = await fetch(ticket.uploadUrl, { method: "POST", body: form });
  const body = (await response.json().catch(() => null)) as { public_id?: string; resource_type?: string; error?: { message?: string } } | null;
  if (!response.ok || !body?.public_id) throw new Error(body?.error?.message ?? "Upload failed.");
  onProgress?.(100);
  return { publicId: body.public_id, resourceType: body.resource_type ?? defaultResourceType, name: file.name };
}
