import { sendPaymentConfirmationEmail } from "./mailer";

type PaymentConfirmationUser = {
  email: string;
  firstName: string;
  selectedPlanType?: string | null;
  program?: string | null;
  selectedCountry?: string | null;
  country?: string | null;
  paymentConfirmationEmailSent?: boolean | null;
  lastPaymentConfirmationEmailSentAt?: Date | string | null;
  save?: () => Promise<unknown>;
};

export async function sendPaymentConfirmationEmailIfNeeded({
  user,
  dashboardUrl,
}: {
  user: PaymentConfirmationUser;
  dashboardUrl: string;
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
