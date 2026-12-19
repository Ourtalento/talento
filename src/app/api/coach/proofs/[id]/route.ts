import { requireCoach } from "../../../../../lib/coaching";
import { ok } from "../../../../../lib/http";
import { reviewProof, teamRouteError } from "../../../../../lib/showing-up-admin";

/** Review a proof submission: { action: "approve" | "request_changes", feedback }. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const proof = await reviewProof(coach, id, body.action, body.feedback);
    return ok({ status: proof.status });
  } catch (error) {
    return teamRouteError(error);
  }
}
