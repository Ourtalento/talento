import { applyOfferPayment, toClientEngagement } from "../../../../lib/consulting";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { sendOfferPaymentEmailIfNeeded } from "../../../../lib/offer-payments";
import { verifyPaystackPayment } from "../../../../lib/paystack";
import { requireAuthenticatedUser } from "../../../../lib/server-auth";
import { Engagement } from "../../../../models/Engagement";
import { Membership } from "../../../../models/Membership";
import { Order } from "../../../../models/Order";

/** Called from the Paystack callback page to confirm a payment straight away. */
export async function POST(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "student") return fail("Forbidden", 403);

    const body = await request.json().catch(() => ({}));
    const reference = String(body.reference ?? "").trim();
    if (!reference) return fail("Payment reference is required.");

    const order = await Order.findOne({ reference, userId: user._id });
    if (!order) return fail("Payment not found.", 404);

    if (order.status !== "paid") {
      const transaction = await verifyPaystackPayment(reference);
      const result = await applyOfferPayment(transaction);
      if (!result.ok) return fail("Payment could not be verified.", 400);
      await sendOfferPaymentEmailIfNeeded(result);
    }

    if (order.offer === "growth_circle") {
      const membership = await Membership.findOne({ userId: user._id });
      return ok({ paid: true, circle: { accessEndsAt: membership?.accessEndsAt ?? null } });
    }

    const engagement = await Engagement.findById(order.engagementId);
    if (!engagement) return fail("Programme not found.", 404);

    return ok({ paid: true, engagement: toClientEngagement(engagement, user) });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Unauthorized") return fail("Unauthorized", 401);
      if (error.message === "Paystack is not configured.") return fail(error.message, 503);
    }
    return handleRouteError(error);
  }
}
