import { requireCatalogueTeam } from "../../../../../../../lib/catalogue/admin";
import { refundCatalogueOrder } from "../../../../../../../lib/catalogue/checkout";
import { catalogueTeamError } from "../../../../../../../lib/catalogue/coach-http";
import { requireCoach } from "../../../../../../../lib/coaching";
import { ok } from "../../../../../../../lib/http";

/** Refunds a paid catalogue order through Paystack and takes back what it gave. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    requireCatalogueTeam(coach);
    const { id } = await params;
    const order = await refundCatalogueOrder(id);
    return ok({ status: order.status });
  } catch (error) {
    return catalogueTeamError(error);
  }
}
