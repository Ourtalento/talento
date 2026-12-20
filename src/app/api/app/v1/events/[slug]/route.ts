import { findPublishedEvent, liveBooking, placesTaken, ticketQrDataUrl, toAppEvent } from "../../../../../../lib/catalogue/events";
import { catalogueAppError } from "../../../../../../lib/catalogue/http";
import { appViewer } from "../../../../../../lib/chat";
import { ok } from "../../../../../../lib/http";
import { EventBooking } from "../../../../../../models/EventBooking";

export const dynamic = "force-dynamic";

/** One event, with the viewer's ticket and its QR code when they have one. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const viewer = await appViewer(request);
    const { slug } = await params;
    const event = await findPublishedEvent(slug);
    const booking = liveBooking(await EventBooking.findOne({ eventId: event._id, userId: viewer.id }).lean<{
      _id: unknown;
      status: string;
      ticketCode: string;
      checkedInAt?: Date | null;
      holdExpiresAt?: Date | null;
    }>());
    const view = toAppEvent(event, { taken: await placesTaken(event._id), booking });
    return ok({
      event: view,
      ticketQr: view.booking?.ticketCode ? await ticketQrDataUrl(view.booking.ticketCode) : null,
    });
  } catch (error) {
    return catalogueAppError(error);
  }
}
