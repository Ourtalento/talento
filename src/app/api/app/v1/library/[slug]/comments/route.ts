import { readJson } from "../../../../../../../lib/app-http";
import { addComment, listComments } from "../../../../../../../lib/catalogue/comments";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { findPublishedItem } from "../../../../../../../lib/catalogue/library";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/** Comments under a video or audio, newest first. `?before=<time>` for older ones. */
export async function GET(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedItem((await params).slug);
    return ok(await listComments(item, viewer, new URL(request.url).searchParams.get("before")));
  } catch (error) {
    return catalogueAppError(error);
  }
}

/** Adds a comment: `{ text }`. */
export async function POST(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedItem((await params).slug);
    return ok(await addComment(item, viewer, await readJson(request)), 201);
  } catch (error) {
    return catalogueAppError(error);
  }
}
