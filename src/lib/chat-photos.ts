import { CHAT_PHOTO_FOLDER } from "./chat";
import { cloudinary } from "./cloudinary";
import { isProofStorageConfigured } from "./proof-storage";

/**
 * A one-time signature so the app can upload a chat photo (or a voice note,
 * which Cloudinary stores as "video") straight to Cloudinary.
 */
export function signChatPhotoUpload(conversationId: string, now = new Date(), type: "photo" | "voice" = "photo") {
  const timestamp = Math.floor(now.getTime() / 1000);
  const params = { folder: `${CHAT_PHOTO_FOLDER}/${conversationId}`, timestamp };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET ?? "");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${type === "voice" ? "video" : "image"}/upload`,
    fields: { ...params, api_key: process.env.CLOUDINARY_API_KEY ?? "", signature },
  };
}

export const isChatPhotoStorageConfigured = isProofStorageConfigured;
