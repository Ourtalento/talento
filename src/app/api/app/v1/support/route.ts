import { handleAppError } from "../../../../../lib/app-http";
import { appViewer, summarize } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { supportChatFor } from "../../../../../lib/support";

export const dynamic = "force-dynamic";

/** The member's support chat (created on first use). Messages go through /conversations/:id/messages. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    const chat = await supportChatFor(viewer.id);
    return ok({ conversation: await summarize(chat.toObject(), viewer) });
  } catch (error) {
    return handleAppError(error);
  }
}
