import { noContent } from "../../../../../../../../lib/app-http";
import { removeComment } from "../../../../../../../../lib/catalogue/comments";
import { catalogueAppError } from "../../../../../../../../lib/catalogue/http";
import { findPublishedItem } from "../../../../../../../../lib/catalogue/library";
import { appViewer } from "../../../../../../../../lib/chat";

export const dynamic = "force-dynamic";

/** Removes a comment: the writer's own, or any for the team. */
export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug, id } = await params;
    const item = await findPublishedItem(slug);
    await removeComment(item, viewer, id);
    return noContent();
  } catch (error) {
    return catalogueAppError(error);
  }
}
