import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../../lib/app-http";
import { appViewer, requireChat } from "../../../../../../../lib/chat";
import { isChatPhotoStorageConfigured, signChatPhotoUpload } from "../../../../../../../lib/chat-photos";
import { ok } from "../../../../../../../lib/http";

/** A signature to upload one photo (or, with ?type=voice or ?type=video, a voice note or video) for this chat straight to storage. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    if (!ctx.canPost) throw new AppApiError(ctx.postBlockedReason || "You can’t post here.", 403);
    if (!isChatPhotoStorageConfigured()) throw new AppApiError("Photo sharing isn’t available yet.", 503);
    const asked = new URL(request.url).searchParams.get("type");
    // Voice notes and videos both go to Cloudinary's video storage.
    const type = asked === "voice" || asked === "video" ? "voice" : "photo";
    return ok(signChatPhotoUpload(String(ctx.conversation._id), new Date(), type));
  } catch (error) {
    return handleAppError(error);
  }
}
