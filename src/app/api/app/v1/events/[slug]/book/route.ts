import { CatalogueError } from "../../../../../../../lib/catalogue/common";
import { bookFreeEvent } from "../../../../../../../lib/catalogue/checkout";
import { findPublishedEvent } from "../../../../../../../lib/catalogue/events";
import { catalogueAppError } from "../../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../../lib/chat";
import { noContent } from "../../../../../../../lib/app-http";
import { ok } from "../../../../../../../lib/http";
import { EventBooking } from "../../../../../../../models/EventBooking";

type Params = { params: Promise<{ slug: string }> };

/** Books a free event straight away. Paid events go through checkout. */
export async function POST(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const { booking } = await bookFreeEvent(slug, viewer.id);
    return ok({ ticketCode: booking.ticketCode }, 201);
  } catch (error) {
    return catalogueAppError(error);
  }
}

/** Gives back a place at a free event. Paid tickets are refunded by the team. */
export async function DELETE(request: Request, { params }: Params) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const event = await findPublishedEvent(slug);
    if (event.priceNgn) throw new CatalogueError("Paid tickets can’t be cancelled here. Message the team for a refund.", 409);
    await EventBooking.updateOne({ eventId: event._id, userId: viewer.id, checkedInAt: null }, { $set: { status: "cancelled" } });
    return noContent();
  } catch (error) {
    return catalogueAppError(error);
  }
}
