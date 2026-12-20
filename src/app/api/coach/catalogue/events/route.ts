import { saveEvent } from "../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";

/** Creates an event. */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    const event = await saveEvent(coach, await body(request));
    return ok({ slug: event.slug }, 201);
  } catch (error) {
    return catalogueTeamError(error);
  }
}
