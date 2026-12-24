import { noContent, readJson } from "../../../../../../../lib/app-http";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { findPublishedItem } from "../../../../../../../lib/catalogue/library";
import { deleteReview, reviewsFor, saveReview } from "../../../../../../../lib/catalogue/reviews";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/** The stars, recent reviews, theirs, and whether they can rate it. */
export async function GET(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedItem((await params).slug);
    return ok(await reviewsFor("library", item._id, viewer.id));
  } catch (error) {
    return catalogueAppError(error);
  }
}

/** Rate it, or change their rating: `{ rating: 1–5, text? }`. */
export async function POST(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedItem((await params).slug);
    await saveReview("library", item._id, viewer.id, await readJson(request));
    return ok(await reviewsFor("library", item._id, viewer.id));
  } catch (error) {
    return catalogueAppError(error);
  }
}

/** Older name for the same thing. */
export const PUT = POST;

/** Takes their review away. */
export async function DELETE(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedItem((await params).slug);
    await deleteReview("library", item._id, viewer.id);
    return noContent();
  } catch (error) {
    return catalogueAppError(error);
  }
}
