import { saveEvent } from "../../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../lib/coaching";
import { ok } from "../../../../../../lib/http";

/** Edits an event. */
export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const coach = await requireCoach();
    const { slug } = await params;
    const event = await saveEvent(coach, await body(request), slug);
    return ok({ slug: event.slug });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
