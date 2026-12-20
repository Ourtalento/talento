import { ok } from "../../../../../../lib/http";
import { adjustPoints } from "../../../../../../lib/points";
import { pointsRouteError, requirePointsAdmin } from "../../../../../../lib/points-admin";

export const dynamic = "force-dynamic";

/** Adds or takes away points by hand, with a reason. Admins and the lead coach only. */
export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const coach = await requirePointsAdmin();
    const { userId } = await params;
    const body = (await request.json().catch(() => ({}))) as { amount?: unknown; note?: unknown };
    const summary = await adjustPoints(coach._id, userId, body.amount, body.note);
    return ok({ balance: summary.balance });
  } catch (error) {
    return pointsRouteError(error);
  }
}
