import { applyOfferPayment, buildBookingUrl } from "./consulting";
import { sendCircleWelcomeEmail, sendOfferPaymentEmail } from "./mailer";
import { createAccountSetupUrl } from "./guest-checkout";
import { AUDIT_SESSIONS, SPRINT_COHORT, asOfferCurrency, engagementName, getInstalmentCount } from "./offers";
import { getSiteUrl } from "./subscriptions";
import { Membership } from "../models/Membership";
import { Order } from "../models/Order";
import { User } from "../models/User";

type Applied = Awaited<ReturnType<typeof applyOfferPayment>>;

/** Send the payment confirmation for an applied offer order, once. */
export async function sendOfferPaymentEmailIfNeeded(result: Applied) {
  if (!result.ok || !result.order) return { sent: false };
  const isCircle = result.order.offer === "growth_circle";
  if (!isCircle && !result.engagement) return { sent: false };

  // Claim the email so the webhook and the browser callback never both send it.
  const claimed = await Order.findOneAndUpdate(
    { _id: result.order._id, confirmationEmailSent: false, status: "paid" },
    { $set: { confirmationEmailSent: true } },
    { new: true }
  );
  if (!claimed) return { sent: false };

  const user = await User.findById(claimed.userId);
  if (!user) return { sent: false };

  try {
    // Paid without an account: include the link to set a password.
    const setupUrl = user.needsPasswordSetup ? await createAccountSetupUrl(user._id) : null;

    if (isCircle) {
      const membership = await Membership.findOne({ userId: user._id });
      await sendCircleWelcomeEmail({
        email: user.email,
        firstName: user.firstName,
        renewal: (membership?.paidMonths ?? 0) > 1,
        accessEndsAt: membership?.accessEndsAt ?? null,
        circleUrl: `${getSiteUrl()}/dashboard/circle`,
        setupUrl,
      });
      return { sent: true };
    }

    const engagement = result.engagement!;
    await sendOfferPaymentEmail({
      email: user.email,
      firstName: user.firstName,
      offerName: engagementName(engagement),
      sprint: Boolean(engagement.sprint),
      sprintCohort:
        engagement.sprintCohort === SPRINT_COHORT.number
          ? { number: SPRINT_COHORT.number, startsLabel: SPRINT_COHORT.startsLabel }
          : null,
      amount: claimed.amount,
      currency: asOfferCurrency(claimed.currency),
      instalmentNumber: claimed.instalmentNumber,
      totalInstalments: getInstalmentCount(engagement),
      nextInstalmentDueAt: engagement.nextInstalmentDueAt ?? null,
      bookingUrl: engagement.sprint ? null : buildBookingUrl({ engagementId: String(engagement._id), origin: getSiteUrl() }),
      programmeUrl: `${getSiteUrl()}/dashboard`,
      setupUrl,
      sessionCount: engagement.offer === "audit" ? AUDIT_SESSIONS : 1,
    });
    return { sent: true };
  } catch (error) {
    // Release the claim so a later call can retry.
    await Order.updateOne({ _id: claimed._id }, { $set: { confirmationEmailSent: false } });
    console.error(`Failed to send offer payment email for order ${String(claimed._id)}`, error);
    return { sent: false, error };
  }
}
