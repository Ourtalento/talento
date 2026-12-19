import { AppApiError } from "../../../../../../../lib/app-auth";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { appViewer, loadMessages, requireChat, sendMessage } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** Messages, newest page first; pass ?before= for older ones. */
export async function GET(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    const beforeParam = new URL(request.url).searchParams.get("before");
    const before = beforeParam ? new Date(beforeParam) : null;
    if (before && Number.isNaN(before.getTime())) throw new AppApiError("Invalid cursor.");
    return ok(await loadMessages(ctx, viewer, before));
  } catch (error) {
    return handleAppError(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    const message = await sendMessage(ctx, viewer, await readJson(request));
    return ok({ message }, 201);
  } catch (error) {
    return handleAppError(error);
  }
}
