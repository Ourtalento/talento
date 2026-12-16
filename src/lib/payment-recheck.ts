import { applyOfferPayment } from "./consulting";
import { getOffer } from "./offers";
import { sendOfferPaymentEmailIfNeeded } from "./offer-payments";
import {
  applyMembershipPayment,
  sendPaymentConfirmationEmailIfNeeded,
} from "./payment-confirmation";
import {
  listPaystackSuccessfulPayments,
  verifyPaystackPayment,
} from "./paystack";
import { verifyPaystackTransaction } from "./programs";
import { getSiteUrl } from "./subscriptions";
import { Order } from "../models/Order";
import { User } from "../models/User";

export type PaymentRecheckResult = {
  /** Payments that were paid on Paystack and are now recorded here. */
  recorded: string[];
  /** Payments started here but not paid (or not finished) on Paystack. */
  unpaid: number;
  /** Paid on Paystack, but the amount or currency did not match. */
  mismatched: string[];
};

/**
 * Ask Paystack about a person's payments and record any that went through
 * but never reached the site (for example when the webhook was missed).
 * Safe to run more than once: each payment is only applied once.
 */
export async function recheckPaystackPayments(userId: string): Promise<PaymentRecheckResult | null> {
  const user = await User.findById(userId);
  if (!user) return null;

  const result: PaymentRecheckResult = { recorded: [], unpaid: 0, mismatched: [] };

  // Consulting offers and Growth Circle: each checkout leaves a pending order.
  const orders = await Order.find({ userId: user._id, method: "paystack", status: "pending" })
    .sort({ createdAt: -1 })
    .limit(10);

  for (const order of orders) {
    const name = getOffer(order.offer).name;
    let transaction;
    try {
      transaction = await verifyPaystackPayment(order.reference);
    } catch (error) {
      if (error instanceof Error && error.message === "Paystack is not configured.") throw error;
      // Paystack has no record of this reference: checkout was never finished.
      result.unpaid += 1;
      continue;
    }

    if (transaction.status !== "success") {
      result.unpaid += 1;
      continue;
    }

    const applied = await applyOfferPayment(transaction);
    if (!applied.ok) {
      result.mismatched.push(name);
      continue;
    }
    if (applied.applied) {
      result.recorded.push(name);
      try {
        await sendOfferPaymentEmailIfNeeded(applied);
      } catch (error) {
        console.error(`Receipt email failed after recheck for ${order.reference}`, error);
      }
    }
  }

  // Student membership plans: the reference is only saved once paid, so look
  // the payments up on Paystack by email.
  if (user.role === "student") {
    const prefix = `Ourtalento-${user._id}-`;
    const payments = await listPaystackSuccessfulPayments(user.email);
    for (const transaction of payments) {
      const reference = transaction.reference ?? "";
      if (!reference.startsWith(prefix) || user.paymentReferences?.includes(reference)) continue;

      if (!verifyPaystackTransaction(transaction, user)) {
        result.mismatched.push("Membership plan");
        continue;
      }

      const applied = await applyMembershipPayment({
        userId: String(user._id),
        reference,
        paidAt: transaction.paid_at,
      });
      if (!applied?.applied) continue;

      result.recorded.push("Membership plan");
      await sendPaymentConfirmationEmailIfNeeded({
        user: applied.user,
        dashboardUrl: `${getSiteUrl()}/dashboard`,
        renewal: applied.renewal,
      });
    }
  }

  return result;
}
