import { handleAppError } from "../../../../../../lib/app-http";
import { appViewer, loadPeople, requireChat, summarize } from "../../../../../../lib/chat";
import { communityMemberCounts } from "../../../../../../lib/communities";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

/** A chat's header, settings and whether the viewer can post. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { id } = await params;
    const ctx = await requireChat(id, viewer);
    const { conversation, community } = ctx;

    const memberCount = community
      ? ((await communityMemberCounts([community.slug])).get(community.slug) ?? 0)
      : (conversation.memberIds ?? []).length;
    const members =
      conversation.kind === "pod" ? [...(await loadPeople(conversation.memberIds ?? [])).values()] : [];

    return ok({
      conversation: await summarize(conversation, viewer, { community, memberCount }),
      members,
      canPost: ctx.canPost,
      postBlockedReason: ctx.postBlockedReason,
      moderator: ctx.moderator,
      community: community
        ? { id: community.slug, description: community.description ?? "", rules: community.rules ?? [], isHome: viewer.user.communitySlug === community.slug }
        : null,
    });
  } catch (error) {
    return handleAppError(error);
  }
}
