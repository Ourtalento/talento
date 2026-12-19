import { requireCoach } from "../../../../../lib/coaching";
import { resolveReport } from "../../../../../lib/community-admin";
import { ok } from "../../../../../lib/http";
import { teamRouteError } from "../../../../../lib/showing-up-admin";

/** Acts on a report: { action: "dismiss" | "resolve" | "remove_message" | "ban", note }. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const report = await resolveReport(coach, id, body.action, body.note);
    return ok({ status: report.status });
  } catch (error) {
    return teamRouteError(error);
  }
}
