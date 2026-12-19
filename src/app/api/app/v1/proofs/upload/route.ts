import { AppApiError, requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { isProofStorageConfigured, signProofUpload } from "../../../../../../lib/proof-storage";

export const dynamic = "force-dynamic";

/** A one-time signature so the app can upload one proof file straight to private storage. */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    if (!isProofStorageConfigured()) throw new AppApiError("Uploads are unavailable right now. Try again later.", 503);
    return ok(signProofUpload(String(user._id)));
  } catch (error) {
    return handleAppError(error);
  }
}
