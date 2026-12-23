import { PROGRAM_MAP } from "./programs";
import {
  canAccessBookCall,
  getAccessStatus,
  getEffectivePricingCountry,
  getProgramPriceForCountry,
  hasCompletedRequiredOnboarding,
  requiresCoreOnboarding,
} from "./programs";
import type { SessionPayload } from "./session";

type SafeUserInput = {
  _id: string;
  role: "student" | "admin" | "coach" | "mentor" | "manager" | "support";
  track?: string | null;
  isLeadCoach?: boolean | null;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  country?: string;
  state?: string;
  program?: keyof typeof PROGRAM_MAP;
  selectedPlanType?: string | null;
  selectedCurrency?: "NGN" | "USD" | "EUR" | null;
  selectedCountry?: string;
  selectedAmount?: number;
  selectedInitialAmount?: number;
  selectedRenewalAmount?: number;
  billingCycle?: string | null;
  initialAccessMonths?: number | null;
  paidMonthsCount?: number | null;
  monthlySubscriptionAmount?: number | null;
  subscriptionExpiresAt?: Date | string | null;
  accessStartDate?: Date | string | null;
  accessEndDate?: Date | string | null;
  nextPaymentDueDate?: Date | string | null;
  subscriptionStage?: string | null;
  accessStatus?: string | null;
  occupation?: string;
  referral?: string;
  about?: string;
  emailVerified: boolean;
  paymentStatus?: boolean;
  paymentConfirmationEmailSent?: boolean;
  lastPaymentConfirmationEmailSentAt?: Date | string | null;
  onboardingStatus?: string;
  profileImageUrl?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export function toSessionUser(user: SafeUserInput): SessionPayload {
  return {
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
    emailVerified: user.emailVerified,
    firstName: user.firstName,
    lastName: user.lastName,
    profileImageUrl: user.profileImageUrl ?? "",
  };
}

export function sanitizeUser(user: SafeUserInput) {
  const program = user.program ? PROGRAM_MAP[user.program] : null;
  const pricingCountry = getEffectivePricingCountry(user);
  const effectiveAccessStatus = getAccessStatus(user);
  const pricing = getProgramPriceForCountry(
    user.selectedPlanType ?? user.program,
    pricingCountry,
    user.subscriptionStage
  );

  return {
    id: user._id.toString(),
    role: user.role,
    track: user.track ?? "community",
    isLeadCoach: Boolean(user.isLeadCoach),
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone ?? "",
    country: user.country ?? "",
    state: user.state ?? "",
    program: program
      ? {
          code: program.code,
          name: program.name,
          label: program.label,
          price: program.price,
        }
      : null,
    selectedPlanType: user.selectedPlanType ?? user.program ?? null,
    selectedCurrency: user.selectedCurrency ?? pricing?.currency ?? null,
    selectedCountry: pricingCountry,
    selectedAmount: user.selectedAmount ?? pricing?.amount ?? 0,
    selectedInitialAmount: user.selectedInitialAmount ?? user.selectedAmount ?? pricing?.amount ?? 0,
    selectedRenewalAmount: user.selectedRenewalAmount ?? pricing?.renewalAmount ?? 0,
    selectedPriceFormatted: pricing?.formatted ?? "",
    billingCycle: user.billingCycle ?? user.selectedPlanType ?? user.program ?? null,
    initialAccessMonths: user.initialAccessMonths ?? pricing?.cycleMonths ?? 1,
    paidMonthsCount: user.paidMonthsCount ?? 0,
    monthlySubscriptionAmount: user.monthlySubscriptionAmount ?? pricing?.renewalAmount ?? null,
    monthlySubscriptionFormatted: pricing?.formattedRenewalAmount ?? null,
    subscriptionExpiresAt: user.subscriptionExpiresAt ?? null,
    accessStartDate: user.accessStartDate ?? null,
    accessEndDate: user.accessEndDate ?? user.subscriptionExpiresAt ?? null,
    nextPaymentDueDate: user.nextPaymentDueDate ?? user.accessEndDate ?? user.subscriptionExpiresAt ?? null,
    subscriptionStage: user.subscriptionStage ?? "initial_3_months",
    accessStatus: effectiveAccessStatus,
    canAccessBookCall: canAccessBookCall(user),
    occupation: user.occupation ?? "",
    referral: user.referral ?? "",
    about: user.about ?? "",
    emailVerified: user.emailVerified,
    paymentStatus: user.paymentStatus ?? false,
    paymentConfirmationEmailSent: user.paymentConfirmationEmailSent ?? false,
    lastPaymentConfirmationEmailSentAt: user.lastPaymentConfirmationEmailSentAt ?? null,
    onboardingStatus: user.onboardingStatus ?? "not_required",
    requiresCoreOnboarding: requiresCoreOnboarding(user),
    hasDashboardAccess: hasCompletedRequiredOnboarding(user),
    profileImageUrl: user.profileImageUrl ?? "",
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
}
