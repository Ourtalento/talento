import { connectToDatabase } from "../../../../lib/db";
import { MediaError, removeImage, storeImage } from "../../../../lib/media-storage";
import { fail, ok, handleRouteError } from "../../../../lib/http";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { sanitizeUser } from "../../../../lib/users";

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const user = await requireAuthenticatedUser();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return fail("Image file is required.");
    }

    const stored = await storeImage(file, "profile-pictures");
    await removeImage(user.profileImagePublicId);

    user.profileImageUrl = stored.url;
    user.profileImagePublicId = stored.publicId;
    await user.save();

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    if (error instanceof MediaError) return fail(error.message, error.status);
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
