import { buildBunnyObjectPath, uploadFileToBunny } from "./bunny";
import { cloudinary } from "./cloudinary";

/**
 * Where uploaded pictures are kept. With the Bunny variables set, files go to
 * Bunny Storage and are served from the Bunny CDN; without them, Cloudinary.
 */
export function isBunnyConfigured() {
  return Boolean(
    process.env.BUNNY_STORAGE_ZONE_NAME?.trim() &&
      process.env.BUNNY_STORAGE_ACCESS_KEY?.trim() &&
      process.env.NEXT_PUBLIC_BUNNY_CDN_BASE_URL?.trim()
  );
}

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Vercel takes request bodies up to 4.5 MB, so pictures stay under 4 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export class MediaError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export type StoredImage = { url: string; publicId: string; provider: "bunny" | "cloudinary" };

/** Checks and stores one picture (a cover, thumbnail or profile photo). */
export async function storeImage(file: File, folder: string): Promise<StoredImage> {
  if (!IMAGE_TYPES.includes(file.type)) throw new MediaError("Upload a JPG, PNG or WebP picture.");
  if (file.size > MAX_IMAGE_BYTES) throw new MediaError("That picture is over 4 MB. Make it smaller and try again.");
  if (file.size === 0) throw new MediaError("That file is empty.");

  if (isBunnyConfigured()) {
    const path = buildBunnyObjectPath({ folder: `ourtalento/${folder}`, originalName: file.name || "image", fallbackExtension: "jpg" });
    try {
      const url = await uploadFileToBunny({ file, path });
      return { url, publicId: `bunny:${path}`, provider: "bunny" };
    } catch (error) {
      // Don't leave the team stuck: log why Bunny said no and use Cloudinary instead.
      console.error("Bunny picture upload failed; using Cloudinary", error);
      if (!process.env.CLOUDINARY_CLOUD_NAME) {
        throw new MediaError("The picture couldn’t be saved: storage refused it. Check the Bunny storage settings.", 502);
      }
    }
  }

  if (!process.env.CLOUDINARY_CLOUD_NAME) throw new MediaError("Picture storage isn’t set up yet.", 503);
  const bytes = Buffer.from(await file.arrayBuffer());
  const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: `ourtalento/${folder}`, resource_type: "image" }, (error, res) => {
      if (error || !res) reject(error ?? new Error("Upload failed."));
      else resolve({ secure_url: res.secure_url, public_id: res.public_id });
    });
    stream.end(bytes);
  });
  return { url: result.secure_url, publicId: result.public_id, provider: "cloudinary" };
}

/** Removes a picture stored by storeImage. Never throws: a stray old file isn't worth failing for. */
export async function removeImage(publicId: string | null | undefined) {
  if (!publicId) return;
  try {
    if (publicId.startsWith("bunny:")) {
      const path = publicId.slice("bunny:".length);
      const zone = process.env.BUNNY_STORAGE_ZONE_NAME?.trim();
      const key = process.env.BUNNY_STORAGE_ACCESS_KEY?.trim();
      if (!zone || !key) return;
      const endpoint = (process.env.BUNNY_STORAGE_ENDPOINT?.trim() || "https://storage.bunnycdn.com").replace(/\/+$/, "");
      await fetch(`${endpoint}/${encodeURIComponent(zone)}/${path.split("/").map(encodeURIComponent).join("/")}`, {
        method: "DELETE",
        headers: { AccessKey: key },
      });
      return;
    }
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.error("Couldn’t remove an old picture", error);
  }
}
