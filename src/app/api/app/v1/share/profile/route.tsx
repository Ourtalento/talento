import { requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";
import { profileCard, profileUrl } from "../../../../../../lib/share-cards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in member's profile card with a QR code, as a picture. ?format=json returns just the link. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    if (new URL(request.url).searchParams.get("format") === "json") return ok({ url: profileUrl(user) });
    return await profileCard(user.toObject());
  } catch (error) {
    return handleAppError(error);
  }
}
