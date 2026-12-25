import { buyLibraryWithPoints } from "../../../../../../../lib/catalogue/checkout";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../../lib/chat";
import { ok } from "../../../../../../../lib/http";

/** Buys the item with Growth points (its points price), with no payment. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const order = await buyLibraryWithPoints(viewer, slug);
    return ok({ reference: order.reference, pointsUsed: order.pointsUsed });
  } catch (error) {
    return catalogueAppError(error);
  }
}
