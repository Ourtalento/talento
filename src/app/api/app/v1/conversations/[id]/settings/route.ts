import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { appViewer, requireChat } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";
import { ConversationRead } from "../../../../../../../models/ConversationRead";

const NOTIFY = ["all", "mentions", "off"];
const HOUR = 60 * 60 * 1000;

/** Notification level for one chat, muting it for a while (muteHours: 0 unmutes), and pinning it to the top. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    const body = await readJson(request);
    const set: Record<string, unknown> = {};

    if ("notify" in body) {
      if (!NOTIFY.includes(String(body.notify))) throw new AppApiError("Choose all, mentions or off.");
      set.notify = String(body.notify);
    }
    if ("muteHours" in body) {
      const hours = Number(body.muteHours);
      if (!Number.isFinite(hours) || hours < 0 || hours > 24 * 365) throw new AppApiError("Choose how long to mute.");
      set.mutedUntil = hours ? new Date(Date.now() + hours * HOUR) : null;
    }
    if ("pinned" in body) set.pinnedAt = body.pinned ? new Date() : null;
    const read = await ConversationRead.findOneAndUpdate(
      { userId: viewer.id, conversationId: ctx.conversation._id },
      { $set: set },
      { upsert: true, new: true }
    );
    return ok({
      notify: read.notify ?? "all",
      mutedUntil: read.mutedUntil && read.mutedUntil.getTime() > Date.now() ? read.mutedUntil : null,
      pinnedByMe: Boolean(read.pinnedAt),
    });
  } catch (error) {
    return handleAppError(error);
  }
}
