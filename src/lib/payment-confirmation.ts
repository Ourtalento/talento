import { sendPaymentConfirmationEmail } from "./mailer";
import { buildPaymentActivation, hasActivePaidAccess } from "./programs";
import { User } from "../models/User";

type PaymentConfirmationUser = {
  email: string;
  firstName: string;
  selectedPlanType?: string | null;
  program?: string | null;
  selectedCountry?: string | null;
  country?: string | null;
  paidMonthsCount?: number | null;
  accessEndDate?: Date | string | null;
  paymentConfirmationEmailSent?: boolean | null;
  lastPaymentConfirmationEmailSentAt?: Date | string | null;
  save?: () => Promise<unknown>;
};

export async function sendPaymentConfirmationEmailIfNeeded({
  user,
  dashboardUrl,
  renewal = false,
}: {
  user: PaymentConfirmationUser;
  dashboardUrl: string;
  renewal?: boolean;
}) {
  if (user.paymentConfirmationEmailSent) {
    return { sent: false, skipped: true };
  }

  try {
    await sendPaymentConfirmationEmail({
      email: user.email,
      firstName: user.firstName,
      program: user.selectedPlanType || user.program || "monthly",
      country: user.selectedCountry || user.country || "DEFAULT",
      dashboardUrl,
      renewal,
      accessEndDate: user.accessEndDate ? new Date(user.accessEndDate) : null,
    });

    user.paymentConfirmationEmailSent = true;
    user.lastPaymentConfirmationEmailSentAt = new Date();
    await user.save?.();

    return { sent: true, skipped: false };
  } catch (error) {
    console.error(`Failed to send payment confirmation email to ${user.email}`, error);
    return { sent: false, skipped: false, error };
  }
}

/**
 * Apply a verified Paystack membership payment exactly once.
 *
 * The webhook and the dashboard callback both call this for the same payment,
 * so the reference is recorded atomically and a second call is a no-op. A
 * payment made before the student's latest activation (for example one an
 * admin already approved by hand) is recorded but does not add more time.
 */
export async function applyMembershipPayment({
  userId,
  reference,
  paidAt,
}: {
  userId: string;
  reference: string;
  paidAt?: string | Date | null;
}) {
  const user = await User.findById(userId);
  if (!user) return null;

  if (user.paymentReferences?.includes(reference)) {
    return { user, applied: false, renewal: false };
  }

  const paidAtDate = paidAt ? new Date(paidAt) : null;
  const alreadyCovered =
    hasActivePaidAccess(user) &&
    Boolean(user.accessStartDate) &&
    Boolean(paidAtDate) &&
    !Number.isNaN(paidAtDate!.getTime()) &&
    new Date(user.accessStartDate!).getTime() >= paidAtDate!.getTime();

  const renewal = (user.paidMonthsCount ?? 0) > 0;
  const update = alreadyCovered
    ? {}
    : {
        ...buildPaymentActivation(user),
        // A renewal gets its own confirmation email.
        ...(renewal ? { paymentConfirmationEmailSent: false } : {}),
      };

  const result = await User.updateOne(
    { _id: user._id, paymentReferences: { $ne: reference } },
    {
      ...(alreadyCovered ? {} : { $set: update }),
      $push: { paymentReferences: { $each: [reference], $slice: -50 } },
    }
  );

  const fresh = await User.findById(userId);
  return {
    user: fresh ?? user,
    applied: result.modifiedCount === 1 && !alreadyCovered,
    renewal,
  };
}
