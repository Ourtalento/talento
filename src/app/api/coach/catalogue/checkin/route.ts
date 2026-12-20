import { checkInTicket } from "../../../../../lib/catalogue/admin";
import { body, catalogueTeamError } from "../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";

/** Checks a ticket in at the door: { code } (typed, or the scanned QR text). */
export async function POST(request: Request) {
  try {
    const coach = await requireCoach();
    return ok(await checkInTicket(coach, String((await body(request)).code ?? "")));
  } catch (error) {
    return catalogueTeamError(error);
  }
}
