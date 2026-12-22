import { requireAppStaff } from "../../../../../../lib/app-staff";
import { handleAppError } from "../../../../../../lib/app-http";
import { managerReports } from "../../../../../../lib/community-manager";
import { ok } from "../../../../../../lib/http";

export const dynamic = "force-dynamic";

/** Open reports from the communities this person manages. */
export async function GET(request: Request) {
  try {
    const user = await requireAppStaff(request, ["manager"]);
    return ok({ reports: await managerReports(user) });
  } catch (error) {
    return handleAppError(error);
  }
}
