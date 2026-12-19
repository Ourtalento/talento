import { AppApiError, requireAppUser } from "../../../../../lib/app-auth";
import { handleAppError, noContent, readJson } from "../../../../../lib/app-http";
import { ok } from "../../../../../lib/http";
import { DeviceToken } from "../../../../../models/DeviceToken";

const PLATFORMS = ["ios", "android", "web"] as const;
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[^\]]+\]$/;

/** Saves this phone's Expo push token for the signed-in person. */
export async function POST(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const token = String(body.token ?? "").trim();
    const platform = String(body.platform ?? "");

    if (!EXPO_TOKEN.test(token)) throw new AppApiError("That push token isn't valid.");
    if (!PLATFORMS.includes(platform as (typeof PLATFORMS)[number])) {
      throw new AppApiError("Unknown platform.");
    }

    // A phone that changes hands moves its token to the new person.
    await DeviceToken.findOneAndUpdate(
      { token },
      { userId: user._id, platform, lastSeenAt: new Date() },
      { upsert: true }
    );
    return ok({ saved: true });
  } catch (error) {
    return handleAppError(error);
  }
}

/** Stops push notifications to this phone. */
export async function DELETE(request: Request) {
  try {
    const user = await requireAppUser(request);
    const body = await readJson(request);
    const token = String(body.token ?? "").trim();
    if (token) await DeviceToken.deleteOne({ token, userId: user._id });
    return noContent();
  } catch (error) {
    return handleAppError(error);
  }
}
