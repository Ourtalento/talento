import { saveBrandDoctorForm } from "../../../../lib/brand-doctor";
import { isLeadOrAdmin, requireCoach } from "../../../../lib/coaching";
import { fail, ok } from "../../../../lib/http";
import { teamRouteError } from "../../../../lib/showing-up-admin";

/** Admins and the lead coach save the Brand Doctor questions. */
export async function PUT(request: Request) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) return fail("Only admins and the lead coach can edit the Brand Doctor.", 403);
    const body = await request.json().catch(() => ({}));
    return ok(await saveBrandDoctorForm(coach, body));
  } catch (error) {
    return teamRouteError(error);
  }
}
