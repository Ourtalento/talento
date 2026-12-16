import { applyOfferPayment, toClientEngagement } from "../../../../lib/consulting";
import { connectToDatabase } from "../../../../lib/db";
import { fail, handleRouteError, ok } from "../../../../lib/http";
import { sendOfferPaymentEmailIfNeeded } from "../../../../lib/offer-payments";
import { hashToken } from "../../../../lib/otp";
import { verifyPaystackPayment } from "../../../../lib/paystack";
import { getSession } from "../../../../lib/session";
import { Engagement } from "../../../../models/Engagement";
import { Membership } from "../../../../models/Membership";
import { Order } from "../../../../models/Order";
import { User } from "../../../../models/User";

/**
 * Called from the Paystack callback page to confirm a payment straight away.
 * Signed-in clients are matched by session; guest checkouts by the private
 * token in their callback link.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    // Older return links could pass the reference twice, as a list.
    const rawReference = Array.isArray(body.reference) ? body.reference[0] : body.reference;
    const reference = String(rawReference ?? "").trim();
    const token = String(body.token ?? "").trim();
    if (!reference) return fail("Payment reference is required.");

    await connectToDatabase();
    const session = await getSession();
    const order = await Order.findOne({ reference });
    const ownsOrder =
      order &&
      ((session?.role === "student" && String(order.userId) === session.userId) ||
        (token && order.guestTokenHash && hashToken(token) === order.guestTokenHash));
    if (!order || !ownsOrder) return fail("Payment not found.", 404);

    const user = await User.findById(order.userId);
    if (!user) return fail("Payment not found.", 404);

    if (order.status !== "paid") {
      const transaction = await verifyPaystackPayment(reference);
      const result = await applyOfferPayment(transaction);
      if (!result.ok) return fail("Payment could not be verified.", 400);
      await sendOfferPaymentEmailIfNeeded(result);
    }

    const needsPasswordSetup = Boolean(user.needsPasswordSetup);

    if (order.offer === "growth_circle") {
      const membership = await Membership.findOne({ userId: user._id });
      return ok({
        paid: true,
        needsPasswordSetup,
        email: user.email,
        circle: { accessEndsAt: membership?.accessEndsAt ?? null },
      });
    }

    const engagement = await Engagement.findById(order.engagementId);
    if (!engagement) return fail("Programme not found.", 404);

    return ok({
      paid: true,
      needsPasswordSetup,
      email: user.email,
      engagement: toClientEngagement(engagement, user),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Paystack is not configured.") {
      return fail(error.message, 503);
    }
    return handleRouteError(error);
  }
}
