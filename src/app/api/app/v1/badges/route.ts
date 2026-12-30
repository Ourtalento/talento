import { requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError } from "../../../../../lib/app-http";
import { getBadges } from "../../../../../lib/badges";
import { ok } from "../../../../../lib/http";

export const dynamic = "force-dynamic";

/** The member's badges and level, worked out from their own activity. */
export async function GET(request: Request) {
  try {
    const user = await requireAppUser(request);
    return ok(await getBadges(user._id));
  } catch (error) {
    return handleAppError(error);
  }
}
