import { requireAppUser } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { growthCard } from "../../../../../../lib/share-cards";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in member's Growth Score as a branded picture, to share. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    return await growthCard(user.toObject());
  } catch (error) {
    return handleAppError(error);
  }
}
