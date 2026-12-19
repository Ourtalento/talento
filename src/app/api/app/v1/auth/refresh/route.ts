import { AppApiError, rotateRefreshToken } from "../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { ok } from "../../../../../../lib/http";

/** Swaps a refresh token for a new pair. Each refresh token works once. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const refreshToken = String(body.refreshToken ?? "");
    if (!refreshToken) throw new AppApiError("Your session has ended. Log in again.", 401);
    return ok({ tokens: await rotateRefreshToken(refreshToken) });
  } catch (error) {
    return handleAppError(error);
  }
}
