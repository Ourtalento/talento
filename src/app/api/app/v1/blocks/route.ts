import { handleAppError } from "../../../../../lib/app-http";
import { appViewer, loadPeople } from "../../../../../lib/chat";
import { ok } from "../../../../../lib/http";
import { Block } from "../../../../../models/Block";

export const dynamic = "force-dynamic";

/** People the viewer has blocked, most recent first. */
export async function GET(request: Request) {
  try {
    const viewer = await appViewer(request);
    const blocks = await Block.find({ blockerId: viewer.id }).sort({ createdAt: -1 }).lean<{ blockedId: unknown; createdAt: Date }[]>();
    const people = await loadPeople(blocks.map((b) => b.blockedId));
    return ok({
      blocked: blocks.map((b) => ({ person: people.get(String(b.blockedId)), blockedAt: b.createdAt })).filter((b) => b.person),
    });
  } catch (error) {
    return handleAppError(error);
  }
}
