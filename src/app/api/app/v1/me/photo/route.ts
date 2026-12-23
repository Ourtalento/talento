import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { toAppUser } from "../../../../../../lib/app-users";
import { ok } from "../../../../../../lib/http";
import { MediaError, removeImage, storeImage } from "../../../../../../lib/media-storage";

export const dynamic = "force-dynamic";

/** Sets the member's profile photo (multipart "file", up to 4 MB). */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new AppApiError("Choose a photo to upload.");
    const stored = await storeImage(file, "profile-pictures");
    await removeImage(user.profileImagePublicId);
    user.profileImageUrl = stored.url;
    user.profileImagePublicId = stored.publicId;
    await user.save();
    return ok({ user: await toAppUser(user.toObject()) });
  } catch (error) {
    if (error instanceof MediaError) return handleAppError(new AppApiError(error.message, error.status));
    return handleAppError(error);
  }
}

/** Removes the profile photo. */
export async function DELETE(request: Request) {
  try {
    const user = await requireAppUser(request);
    await removeImage(user.profileImagePublicId);
    user.profileImageUrl = "";
    user.profileImagePublicId = "";
    await user.save();
    return ok({ user: await toAppUser(user.toObject()) });
  } catch (error) {
    return handleAppError(error);
  }
}
