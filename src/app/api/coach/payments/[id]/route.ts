import { audit } from "../../../../../lib/audit";
import { applyManualPayment } from "../../../../../lib/consulting";
import { coachRouteError } from "../../../../../lib/coach-route";
import { isLeadOrAdmin, requireCoach } from "../../../../../lib/coaching";
import { fail, ok } from "../../../../../lib/http";
import { sendOfferPaymentEmailIfNeeded } from "../../../../../lib/offer-payments";
import { Order } from "../../../../../models/Order";

/** Lead coach / admin: confirm a manual (bank transfer) payment arrived, or dismiss the request. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const coach = await requireCoach();
    if (!isLeadOrAdmin(coach)) return fail("Only the lead coach can confirm payments.", 403);

    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    if (body.action === "dismiss") {
      const dismissed = await Order.findOneAndUpdate(
        { _id: id, method: "manual", status: "pending" },
        { $set: { status: "failed" } },
        { new: true }
      );
      if (!dismissed) return fail("That request is no longer pending.", 409);
      await audit({ actor: coach, action: "payment.dismiss", category: "payment", summary: `Dismissed a manual payment claim`, target: { type: "order", id } });
      return ok({ dismissed: true });
    }

    if (body.action !== "confirm") return fail("Choose confirm or dismiss.");

    const result = await applyManualPayment(id, String(coach._id));
    if (!result.ok) {
      if (result.reason === "not_pending") return fail("That payment was already handled.", 409);
      if (result.reason === "order_not_found") return fail("Payment request not found.", 404);
      return fail("Couldn't confirm that payment.", 400);
    }

    await audit({ actor: coach, action: "payment.confirm", category: "payment", severity: "warning", summary: `Confirmed a manual payment`, target: { type: "order", id } });
    const email = await sendOfferPaymentEmailIfNeeded(result);
    return ok({ confirmed: true, emailSent: email.sent });
  } catch (error) {
    return coachRouteError(error);
  }
}
