import { cancelEvent } from "../../../../../../../lib/catalogue/admin";
import { catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";

/** Cancels an event and pushes everyone with a ticket. */
export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const { notified } = await cancelEvent(coach, slug);
    return ok({ cancelled: true, notified });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
