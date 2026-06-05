import { connectToDatabase } from "../../../../lib/db";
import { cloudinary } from "../../../../lib/cloudinary";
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

    const bytes = Buffer.from(await file.arrayBuffer());
    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "Ourtalento/profile-pictures",
          resource_type: "image",
        },
        (error, result) => {
          if (error || !result) {
            reject(error ?? new Error("Upload failed."));
            return;
          }

          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        }
      );

      stream.end(bytes);
    });

    if (user.profileImagePublicId) {
      await cloudinary.uploader.destroy(user.profileImagePublicId, {
        resource_type: "image",
      });
    }

    user.profileImageUrl = uploadResult.secure_url;
    user.profileImagePublicId = uploadResult.public_id;
    await user.save();

    return ok({ user: sanitizeUser(user.toObject()) });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return fail("Unauthorized", 401);
    }

    return handleRouteError(error);
  }
}
