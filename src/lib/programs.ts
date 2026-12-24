export type PlanType = "monthly" | "three_months" | "yearly";
export type ProgramCode = PlanType | "core" | "private" | "elite";
export type CurrencyCode = "NGN" | "USD" | "EUR";
export type PricingRegion = "NG" | "USD" | "EUR";
export type AccessStatus = "overview_only" | "active" | "expired";
export type SubscriptionStage = "initial_3_months" | "renewal";

export type ProgramOption = {
  code: ProgramCode;
  name: string;
  label: string;
  price: number;
  internationalPrice: number;
};

export type PlanConfig = {
  currency: CurrencyCode;
  initialAmount: number;
  initialCycleMonths: number;
  initialRequiredPaidMonths: number;
  renewalAmount: number;
  renewalCycleMonths: number;
};

export type ProgramPricing = {
  amount: number;
  currency: CurrencyCode;
  formatted: string;
  renewalAmount: number | null;
  formattedRenewalAmount: string | null;
  cycleMonths: number;
};

export const PLAN_TYPES = ["monthly", "yearly", "three_months"] as const;

// International prices converted from NGN using open.er-api.com rates on 2026-11-12.
// Europe (EUR) and other countries (USD) keep the existing community plans.
// Nigeria has one community plan: the Growth Circle, ₦4,800 a month. Older
// Nigerian plans (yearly ₦40,000, three-month ₦30,000, monthly ₦3,400) are
// retired, so any member still on one renews at this price.
export const NIGERIA_COMMUNITY_MONTHLY = 4800;

const NIGERIA_PLAN: PlanConfig = {
  currency: "NGN",
  initialAmount: NIGERIA_COMMUNITY_MONTHLY,
  initialCycleMonths: 1,
  initialRequiredPaidMonths: 1,
  renewalAmount: NIGERIA_COMMUNITY_MONTHLY,
  renewalCycleMonths: 1,
};

export const PLANS: Record<PricingRegion, Record<PlanType, PlanConfig>> = {
  NG: {
    yearly: NIGERIA_PLAN,
    monthly: NIGERIA_PLAN,
    three_months: NIGERIA_PLAN,
  },
  USD: {
    yearly: {
      currency: "USD",
      initialAmount: 29.64,
      initialCycleMonths: 12,
      initialRequiredPaidMonths: 12,
      renewalAmount: 29.64,
      renewalCycleMonths: 12,
    },
    monthly: {
      currency: "USD",
      initialAmount: 2.52,
      initialCycleMonths: 1,
      initialRequiredPaidMonths: 1,
      renewalAmount: 2.52,
      renewalCycleMonths: 1,
    },
    three_months: {
      currency: "USD",
      initialAmount: 40,
      initialCycleMonths: 1,
      initialRequiredPaidMonths: 1,
      renewalAmount: 40,
      renewalCycleMonths: 1,
    },
  },
  // Spain and the rest of the euro area: the same prices on the website and in the app.
  EUR: {
    yearly: {
      currency: "EUR",
      initialAmount: 167,
      initialCycleMonths: 12,
      initialRequiredPaidMonths: 12,
      renewalAmount: 167,
      renewalCycleMonths: 12,
    },
    monthly: {
      currency: "EUR",
      initialAmount: 14.6,
      initialCycleMonths: 1,
      initialRequiredPaidMonths: 1,
      renewalAmount: 14.6,
      renewalCycleMonths: 1,
    },
    three_months: {
      currency: "EUR",
      initialAmount: 35,
      initialCycleMonths: 1,
      initialRequiredPaidMonths: 1,
      renewalAmount: 35,
      renewalCycleMonths: 1,
    },
  },
};

export const PROGRAMS: ProgramOption[] = [
  {
    code: "monthly",
    name: "Monthly Plan",
    label: "Monthly Plan",
    price: PLANS.NG.monthly.initialAmount,
    internationalPrice: PLANS.USD.monthly.initialAmount,
  },
  {
    code: "yearly",
    name: "Yearly Plan",
    label: "Yearly Plan",
    price: PLANS.NG.yearly.initialAmount,
    internationalPrice: PLANS.USD.yearly.initialAmount,
  },
];

const LEGACY_PROGRAMS: ProgramOption[] = [
  {
    code: "three_months",
    name: "Starter Plan for Founders",
    label: "Starter Plan for Founders",
    price: PLANS.NG.three_months.initialAmount,
    internationalPrice: PLANS.USD.three_months.initialAmount,
  },
  {
    code: "core",
    name: "Talento Core Program",
    label: "Talento Core Program (Legacy)",
    price: 0,
    internationalPrice: 30,
  },
  {
    code: "private",
    name: "Talento Private Program",
    label: "Talento Private Program (Legacy)",
    price: 200000,
    internationalPrice: 150,
  },
  {
    code: "elite",
    name: "Talento Elite Program",
    label: "Talento Elite Program (Legacy)",
    price: 750000,
    internationalPrice: 500,
  },
];

export const ALL_PROGRAMS = [...PROGRAMS, ...LEGACY_PROGRAMS];
export const PROGRAM_CODES = ALL_PROGRAMS.map((program) => program.code);

export const OCCUPATIONS = [
  "Undergraduate",
  "Graduate",
  "Youth Corper",
  "Creator",
  "Young Professional",
] as const;

export const REFERRALS = ["Social Media", "Friend", "Google", "Event"] as const;

export const PROGRAM_MAP = Object.fromEntries(
  ALL_PROGRAMS.map((program) => [program.code, program])
) as Record<ProgramCode, ProgramOption>;

export function isPlanType(value: string | null | undefined): value is PlanType {
  return PLAN_TYPES.includes(value as PlanType);
}

export function getProgramByCode(code: string | null | undefined) {
  if (!code) return null;
  return ALL_PROGRAMS.find((program) => program.code === code) ?? null;
}

export function formatNaira(amount: number) {
  if (amount <= 0) return "Free";
  return `₦${amount.toLocaleString("en-NG")}`;
}

export function formatUsd(amount: number) {
  return `$${amount.toLocaleString("en-US")}`;
}

/** "€167" or "€14.60": cents only when there are any, and then both digits. */
export function formatEuro(amount: number) {
  const cents = Math.round(amount * 100) % 100 !== 0;
  return `€${amount.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function formatMoney(amount: number, currency: CurrencyCode) {
  if (currency === "NGN") return formatNaira(amount);
  if (currency === "EUR") return formatEuro(amount);
  return formatUsd(amount);
}

const NIGERIAN_COUNTRY_KEYS = new Set(["nigeria", "ng", "nga"]);

const EURO_COUNTRY_KEYS = new Set([
  "at",
  "austria",
  "be",
  "belgium",
  "cy",
  "cyprus",
  "de",
  "germany",
  "ee",
  "estonia",
  "es",
  "esp",
  "spain",
  "fi",
  "finland",
  "fr",
  "fra",
  "france",
  "gr",
  "greece",
  "ie",
  "ireland",
  "it",
  "ita",
  "italy",
  "lt",
  "lithuania",
  "lu",
  "luxembourg",
  "lv",
  "latvia",
  "mt",
  "malta",
  "nl",
  "nld",
  "netherlands",
  "pt",
  "prt",
  "portugal",
  "si",
  "slovenia",
  "sk",
  "slovakia",
  "ad",
  "andorra",
  "mc",
  "monaco",
  "sm",
  "san marino",
  "va",
  "vatican city",
  "me",
  "montenegro",
  "xk",
  "kosovo",
]);

const USD_COUNTRY_KEYS = new Set([
  "us",
  "usa",
  "united states",
  "united states of america",
  "ec",
  "ecuador",
  "sv",
  "el salvador",
  "tl",
  "timor-leste",
  "east timor",
  "mh",
  "marshall islands",
  "fm",
  "micronesia",
  "pw",
  "palau",
  "zw",
  "zimbabwe",
  "pa",
  "panama",
]);

function normalizeCountryKey(country: string | null | undefined) {
  return String(country ?? "")
    .trim()
    .toLowerCase()
    .replace(/\./g, "");
}

export function isNigerianCountry(country: string | null | undefined) {
  return NIGERIAN_COUNTRY_KEYS.has(normalizeCountryKey(country));
}

export function isEuroCountry(country: string | null | undefined) {
  return EURO_COUNTRY_KEYS.has(normalizeCountryKey(country));
}

export function isUsdCountry(country: string | null | undefined) {
  return USD_COUNTRY_KEYS.has(normalizeCountryKey(country));
}

export function getPricingRegion(country: string | null | undefined): PricingRegion {
  if (isNigerianCountry(country)) return "NG";
  if (isEuroCountry(country)) return "EUR";
  if (isUsdCountry(country)) return "USD";
  return "USD";
}

export function getCountryFromHeaders(headers: Headers) {
  return headers.get("x-vercel-ip-country") || "DEFAULT";
}

export function getPricingCountryFromRequest(
  request: Request,
  fallbackCountry?: string | null
) {
  const country = getCountryFromHeaders(request.headers);
  if (country !== "DEFAULT") return country;
  if (fallbackCountry && isNigerianCountry(fallbackCountry)) return "NG";
  return "DEFAULT";
}

export function getEffectivePricingCountry(user: {
  selectedCountry?: string | null;
  country?: string | null;
}) {
  const selectedCountry = String(user.selectedCountry ?? "").trim();
  if (selectedCountry && selectedCountry !== "DEFAULT") return selectedCountry;

  const country = String(user.country ?? "").trim();
  return country || "DEFAULT";
}

export function getPlanConfig(
  planType: string | null | undefined,
  country: string | null | undefined
) {
  if (!isPlanType(planType)) return null;
  return PLANS[getPricingRegion(country)][planType];
}

export function getSelectedPlanType(user: {
  selectedPlanType?: string | null;
  program?: string | null;
}) {
  if (isPlanType(user.selectedPlanType)) return user.selectedPlanType;
  if (isPlanType(user.program)) return user.program;
  return null;
}

export function getBillablePlan(user: {
  selectedPlanType?: string | null;
  program?: string | null;
  selectedCountry?: string | null;
  country?: string | null;
  subscriptionStage?: string | null;
}) {
  const planType = getSelectedPlanType(user) ?? "monthly";
  const country = getEffectivePricingCountry(user);
  const plan = getPlanConfig(planType, country) ?? PLANS.USD.monthly;
  const inRenewal = user.subscriptionStage === "renewal";
  const amount = inRenewal ? plan.renewalAmount : plan.initialAmount;
  const cycleMonths = inRenewal ? plan.renewalCycleMonths : plan.initialCycleMonths;

  return { planType, country, plan, amount, cycleMonths };
}

export function getPaystackBillablePlan(user: {
  selectedPlanType?: string | null;
  program?: string | null;
  selectedCountry?: string | null;
  country?: string | null;
  subscriptionStage?: string | null;
}) {
  const billable = getBillablePlan(user);
  const pricingRegion = getPricingRegion(billable.country);

  if (pricingRegion === "NG") {
    return {
      ...billable,
      chargeAmount: billable.amount,
      chargeCurrency: "NGN" as const,
      displayAmount: billable.amount,
      displayCurrency: "NGN" as const,
      exchangeRate: null,
      exchangeRateSource: null,
      exchangeRateFetchedAt: null,
    };
  }

  return {
    ...billable,
    chargeAmount: null,
    chargeCurrency: "NGN" as const,
    displayAmount: billable.amount,
    displayCurrency: billable.plan.currency,
    exchangeRate: null,
    exchangeRateSource: null,
    exchangeRateFetchedAt: null,
  };
}

export async function resolvePaystackBillablePlan(user: {
  selectedPlanType?: string | null;
  program?: string | null;
  selectedCountry?: string | null;
  country?: string | null;
  subscriptionStage?: string | null;
}) {
  const billable = getBillablePlan(user);
  const pricingRegion = getPricingRegion(billable.country);

  if (pricingRegion === "NG") {
    return {
      ...billable,
      chargeAmount: billable.amount,
      chargeCurrency: "NGN" as const,
      displayAmount: billable.amount,
      displayCurrency: "NGN" as const,
      exchangeRate: null,
      exchangeRateSource: null,
      exchangeRateFetchedAt: null,
    };
  }

  const { convertInternationalPriceToNgn } = await import("./exchange-rates");
  const internationalCurrency = billable.plan.currency;

  if (internationalCurrency !== "USD" && internationalCurrency !== "EUR") {
    throw new Error(`Unsupported international currency: ${internationalCurrency}`);
  }

  const conversion = await convertInternationalPriceToNgn(
    billable.amount,
    internationalCurrency
  );

  return {
    ...billable,
    chargeAmount: conversion.chargeAmount,
    chargeCurrency: "NGN" as const,
    displayAmount: billable.amount,
    displayCurrency: billable.plan.currency,
    exchangeRate: conversion.exchangeRate,
    exchangeRateSource: conversion.exchangeRateSource,
    exchangeRateFetchedAt: conversion.exchangeRateFetchedAt,
  };
}

// Paystack fees, when passed to the customer, are at most 3.9% + NGN 100
// (international cards) and NGN 2,000 + NGN 100 for local cards. Allow that
// much on top of the expected amount when `requested_amount` is missing.
function isWithinPaystackFeeMargin(charged: number, expected: number) {
  if (charged < expected) return false;
  const maxGrossedUp = (expected + 100) / (1 - 0.039) + 1;
  return charged <= Math.max(maxGrossedUp, expected + 2101);
}

export function getPaystackBaseAmount(
  transaction: { amount: number; requested_amount?: number | null },
  expectedAmount: number
) {
  const requested = Number(transaction.requested_amount);
  if (Number.isFinite(requested) && requested > 0) {
    return requested / 100;
  }

  const charged = transaction.amount / 100;
  if (
    Number.isFinite(expectedAmount) &&
    expectedAmount > 0 &&
    isWithinPaystackFeeMargin(charged, expectedAmount)
  ) {
    return expectedAmount;
  }

  return charged;
}

export function verifyPaystackTransaction(
  transaction: {
    amount: number;
    requested_amount?: number | null;
    currency: string;
    metadata?: Record<string, string>;
  },
  user: {
    selectedPlanType?: string | null;
    program?: string | null;
    selectedCountry?: string | null;
    country?: string | null;
    subscriptionStage?: string | null;
  }
) {
  const planType = getSelectedPlanType(user);
  const metadataPlanType = transaction.metadata?.planType ?? transaction.metadata?.program;
  const metadataAmount = Number(transaction.metadata?.amount);
  // When Paystack fees are passed on to the customer, `amount` includes the
  // fee (e.g. NGN 3,553.30 for a NGN 3,400 plan). `requested_amount` is the
  // amount we asked for, so compare against that.
  const chargedAmount = getPaystackBaseAmount(transaction, metadataAmount);

  if (!planType || metadataPlanType !== planType) {
    return false;
  }

  if (transaction.currency !== "NGN") {
    return false;
  }

  if (!Number.isFinite(metadataAmount) || metadataAmount !== chargedAmount) {
    return false;
  }

  const billable = getBillablePlan(user);
  const pricingRegion = getPricingRegion(billable.country);

  if (pricingRegion === "NG") {
    return billable.amount === chargedAmount;
  }

  const metadataDisplayAmount = Number(transaction.metadata?.displayAmount);
  const metadataDisplayCurrency = transaction.metadata?.displayCurrency;

  return (
    metadataDisplayAmount === billable.amount &&
    metadataDisplayCurrency === billable.plan.currency
  );
}

export function getProgramPriceForCountry(
  code: string | null | undefined,
  country: string | null | undefined,
  subscriptionStage?: string | null
): ProgramPricing | null {
  if (isPlanType(code)) {
    const plan = getPlanConfig(code, country);
    if (!plan) return null;
    const inRenewal = subscriptionStage === "renewal";
    const amount = inRenewal ? plan.renewalAmount : plan.initialAmount;
    return {
      amount,
      currency: plan.currency,
      formatted: formatMoney(amount, plan.currency),
      renewalAmount: plan.renewalAmount,
      formattedRenewalAmount: formatMoney(plan.renewalAmount, plan.currency),
      cycleMonths: inRenewal ? plan.renewalCycleMonths : plan.initialCycleMonths,
    };
  }

  const program = getProgramByCode(code);
  if (!program) return null;
  const region = getPricingRegion(country);
  const currency = region === "NG" ? "NGN" : region === "EUR" ? "EUR" : "USD";
  const amount =
    region === "NG"
      ? program.price
      : region === "EUR"
        ? getPlanConfig(code, country)?.initialAmount ?? program.internationalPrice
        : program.internationalPrice;
  return {
    amount,
    currency,
    formatted: formatMoney(amount, currency),
    renewalAmount: null,
    formattedRenewalAmount: null,
    cycleMonths: 1,
  };
}

/** Community plans someone in this country can sign up for. Nigeria has only the monthly Growth Circle. */
export function getAvailablePrograms(country: string | null | undefined) {
  return getPricingRegion(country) === "NG"
    ? PROGRAMS.filter((program) => program.code === "monthly")
    : PROGRAMS;
}

export function getProgramLabelForCountry(
  program: ProgramOption,
  country: string | null | undefined
) {
  const pricing = getProgramPriceForCountry(program.code, country);
  if (getPricingRegion(country) === "NG") {
    return `Growth Circle (${pricing?.formatted ?? formatNaira(NIGERIA_COMMUNITY_MONTHLY)}/month)`;
  }
  if (program.code === "yearly") {
    return `${program.name} (${pricing?.formatted ?? program.label}/year)`;
  }
  if (program.code === "monthly") {
    return `${program.name} (${pricing?.formatted ?? program.label}/month)`;
  }
  if (program.code === "three_months") {
    return `${program.name} (${pricing?.formatted ?? program.label}/month)`;
  }
  return `${program.name} (${pricing?.formatted ?? program.label})`;
}

export function isFreeProgram(
  code: string | null | undefined,
  country?: string | null
) {
  const pricing = getProgramPriceForCountry(code, country);
  return Boolean(pricing && pricing.amount <= 0);
}

export function requiresPayment(
  code: string | null | undefined,
  country?: string | null
) {
  return !isFreeProgram(code, country);
}

export function requiresCoreOnboarding(_user?: unknown) {
  void _user;
  return false;
}

export function hasCompletedRequiredOnboarding(_user?: unknown) {
  void _user;
  return true;
}

export function getAccessStatus(user: {
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  if (!user.paymentStatus) return "overview_only" as AccessStatus;
  if (user.accessStatus === "expired") return "expired" as AccessStatus;
  const endDate = user.accessEndDate ?? user.subscriptionExpiresAt;
  if (endDate && new Date(endDate).getTime() < Date.now()) {
    return "expired" as AccessStatus;
  }
  return "active" as AccessStatus;
}

export function hasActivePaidAccess(user: {
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  return user.paymentStatus === true && getAccessStatus(user) === "active";
}

export function hasSelfPacedLearningAccess(user: {
  program?: string | null;
  country?: string | null;
  paymentStatus?: boolean | null;
  onboardingStatus?: string | null;
  accessStatus?: string | null;
  selectedPlanType?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  if (getSelectedPlanType(user)) return hasActivePaidAccess(user);
  return isFreeProgram(user.program, user.country) || hasActivePaidAccess(user);
}

export function hasFullProgramAccess(user: {
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  return hasActivePaidAccess(user);
}

export function canAccessBookCall(user: {
  paymentStatus?: boolean | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  return hasActivePaidAccess(user);
}

export function canAccessLessonScope(
  user: {
    program?: string | null;
    country?: string | null;
    paymentStatus?: boolean | null;
    accessStatus?: string | null;
    selectedPlanType?: string | null;
    accessEndDate?: Date | string | null;
    subscriptionExpiresAt?: Date | string | null;
  },
  _moduleNumber: number,
  _weekNumber?: number
) {
  void _moduleNumber;
  void _weekNumber;
  return hasSelfPacedLearningAccess(user);
}

export function hasLiveClassAccess(user: {
  program?: string | null;
  country?: string | null;
  paymentStatus?: boolean | null;
  onboardingStatus?: string | null;
  accessStatus?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  return hasActivePaidAccess(user);
}

export function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

export function buildPaymentActivation(user: {
  selectedPlanType?: string | null;
  program?: string | null;
  selectedCountry?: string | null;
  country?: string | null;
  paidMonthsCount?: number | null;
  subscriptionStage?: string | null;
  accessEndDate?: Date | string | null;
  subscriptionExpiresAt?: Date | string | null;
}) {
  const billable = getBillablePlan(user);
  const now = new Date();
  const currentEnd = user.accessEndDate ?? user.subscriptionExpiresAt;
  const startDate =
    currentEnd && new Date(currentEnd).getTime() > now.getTime()
      ? new Date(currentEnd)
      : now;
  const paidMonthsCount =
    (user.paidMonthsCount ?? 0) +
    billable.cycleMonths;
  const subscriptionStage: SubscriptionStage =
    paidMonthsCount >= billable.plan.initialRequiredPaidMonths
      ? "renewal"
      : "initial_3_months";
  const accessEndDate = addMonths(startDate, billable.cycleMonths);

  return {
    paymentStatus: true,
    accessStatus: "active" as AccessStatus,
    accessStartDate: now,
    accessEndDate,
    nextPaymentDueDate: accessEndDate,
    subscriptionExpiresAt: accessEndDate,
    paidMonthsCount,
    subscriptionStage,
    subscriptionReminderSent: [],
  };
}

export const PAYMENT_DETAILS = {
  bankName: process.env.NEXT_PUBLIC_TALENTO_BANK_NAME ?? "Example Bank",
  accountName:
    process.env.NEXT_PUBLIC_TALENTO_ACCOUNT_NAME ?? "Talento Learning Ltd",
  accountNumber:
    process.env.NEXT_PUBLIC_TALENTO_ACCOUNT_NUMBER ?? "0001234567",
  whatsappNumber:
    process.env.NEXT_PUBLIC_TALENTO_WHATSAPP_NUMBER ?? "2348000000000",
};

export function getPaymentWhatsappLink(programName: string) {
  const sanitized = PAYMENT_DETAILS.whatsappNumber.replace(/[^\d]/g, "");
  const message = encodeURIComponent(
    `Hello Ourtalento, I have made payment for ${programName}. I am sending my proof of payment for confirmation.`
  );

  return `https://wa.me/${sanitized}?text=${message}`;
}
