import { noContent, readJson } from "../../../../../../../lib/app-http";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { findPublishedProduct } from "../../../../../../../lib/catalogue/products";
import { deleteReview, reviewsFor, saveReview } from "../../../../../../../lib/catalogue/reviews";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/** The stars, recent reviews, theirs, and whether they can rate it. */
export async function GET(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedProduct((await params).slug);
    return ok(await reviewsFor("product", item._id, viewer.id));
  } catch (error) {
    return catalogueAppError(error);
  }
}

/** Rate it, or change their rating: `{ rating: 1–5, text? }`. */
export async function POST(request: Request, { params }: Ctx) {
  try {
    const viewer = await appViewer(request);
    const item = await findPublishedProduct((await params).slug);
    await saveReview("product", item._id, viewer.id, await readJson(request));
    return ok(await reviewsFor("product", item._id, viewer.id));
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
    const item = await findPublishedProduct((await params).slug);
    await deleteReview("product", item._id, viewer.id);
    return noContent();
  } catch (error) {
    return catalogueAppError(error);
  }
}
