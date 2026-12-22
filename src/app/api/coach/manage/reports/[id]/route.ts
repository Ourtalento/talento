import { ok } from "../../../../../../lib/http";
import { teamRouteError } from "../../../../../../lib/showing-up-admin";
import { resolveReport } from "../../../../../../lib/community-admin";
import { requirePortalUser } from "../../../../../../lib/staff";

/** Dismiss, resolve, remove the message or remove the person, for a report from the manager's communities. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePortalUser(["manager"]);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const report = await resolveReport(user, id, body.action, body.note);
    return ok({ id: String(report._id), status: report.status });
  } catch (error) {
    return teamRouteError(error);
  }
}
