import { AppApiError } from "../../../../../../lib/app-auth";
import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer, readableConversationIds } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { createRealtimeToken, isRealtimeConfigured } from "../../../../../../lib/realtime";

/**
 * A short-lived Ably token for the signed-in person's own channel and chats.
 * Answers 503 when realtime isn't set up; the app then checks for messages
 * every few seconds instead.
 */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    if (!isRealtimeConfigured()) throw new AppApiError("Realtime isn’t set up.", 503);
    const tokenRequest = await createRealtimeToken(viewer.id, await readableConversationIds(viewer));
    return ok({ tokenRequest });
  } catch (error) {
    return handleAppError(error);
  }
}
