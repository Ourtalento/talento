import { requireAppStaff } from "../../../../../../../lib/app-staff";
import { handleAppError, readJson } from "../../../../../../../lib/app-http";
import { resolveReport } from "../../../../../../../lib/community-admin";
import { ok } from "../../../../../../../lib/http";

/** Dismiss, mark handled, remove the message, or remove the person. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAppStaff(request, ["manager"]);
    const { id } = await params;
    const body = await readJson(request);
    const report = await resolveReport(user, id, body.action, body.note);
    return ok({ id: String(report._id), status: report.status });
  } catch (error) {
    return handleAppError(error);
  }
}
