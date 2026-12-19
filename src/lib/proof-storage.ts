import { cloudinary } from "./cloudinary";

/**
 * Proof files live in Cloudinary as "authenticated" assets: they can't be
 * opened without a signed link, and only reviewers get one. The app uploads
 * straight to Cloudinary with a signature from us, so big files skip our API.
 */
const FOLDER = "ourtalento/proof";
const LINK_TTL_SECONDS = 60 * 60;

export function proofFolder(userId: string) {
  return `${FOLDER}/${userId}`;
}

export function isProofStorageConfigured() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

/** What the app needs to upload one file into this person's private proof folder. */
export function signProofUpload(userId: string, now = new Date()) {
  const timestamp = Math.floor(now.getTime() / 1000);
  const params = { folder: proofFolder(userId), timestamp, type: "authenticated" };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET ?? "");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/auto/upload`,
    fields: { ...params, api_key: process.env.CLOUDINARY_API_KEY ?? "", signature },
  };
}

/** True when a file id the app sent really is in this person's proof folder. */
export function ownsProofFile(userId: string, publicId: string) {
  return publicId.startsWith(`${proofFolder(userId)}/`) && !publicId.includes("..");
}

/** A link a reviewer can open for the next hour, or null when storage isn't set up. */
export function proofFileUrl(file: { publicId: string; resourceType?: string | null }): string | null {
  if (!isProofStorageConfigured()) return null;
  return cloudinary.url(file.publicId, {
    type: "authenticated",
    resource_type: file.resourceType === "raw" ? "raw" : "image",
    sign_url: true,
    secure: true,
    expires_at: Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS,
  });
}

export async function deleteProofFiles(files: { publicId: string; resourceType?: string | null }[]) {
  for (const type of ["image", "raw"] as const) {
    const ids = files.filter((f) => (f.resourceType === "raw" ? "raw" : "image") === type).map((f) => f.publicId);
    if (ids.length) await cloudinary.api.delete_resources(ids, { type: "authenticated", resource_type: type });
  }
}
