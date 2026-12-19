import { handleAppError, readJson } from "../../../../../../lib/app-http";
import { appViewer, openDirectMessage, summarize } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";

/** Opens (or starts) a direct message with someone. */
export async function POST(request: Request) {
  try {
    const viewer = await appViewer(request);
    const body = await readJson(request);
    const conversation = await openDirectMessage(viewer, String(body.userId ?? ""));
    return ok({ conversation: await summarize(conversation.toObject(), viewer) });
  } catch (error) {
    return handleAppError(error);
  }
}
