import { revokeRefreshToken } from "../../../../../../lib/app-auth";
import { handleAppError, noContent, readJson } from "../../../../../../lib/app-http";
import { connectToDatabase } from "../../../../../../lib/db";
import { DeviceToken } from "../../../../../../models/DeviceToken";

/** Ends this phone's sign-in and stops its push notifications. */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const refreshToken = String(body.refreshToken ?? "");
    const pushToken = String(body.pushToken ?? "");

    if (refreshToken) await revokeRefreshToken(refreshToken);
    if (pushToken) {
      await connectToDatabase();
      await DeviceToken.deleteOne({ token: pushToken });
    }
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
