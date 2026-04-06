import { clearSessionCookie } from "../../../../lib/session";
import { ok, handleRouteError } from "../../../../lib/http";

export async function POST() {
  try {
    await clearSessionCookie();
    return ok({ loggedOut: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
