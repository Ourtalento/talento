import { requireCatalogueTeam } from "../../../../../../../lib/catalogue/admin";
import { advanceFulfilment } from "../../../../../../../lib/catalogue/checkout";
import { body, catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";

/** Moves a merch order on: { status: "packed" | "shipped" | "delivered", note }. The buyer gets a push and an email. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const { id } = await params;
    const input = await body(request);
    const order = await advanceFulfilment(id, String(input.status ?? ""), String(input.note ?? ""));
    return ok({ status: order.get("fulfilment.status") });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
