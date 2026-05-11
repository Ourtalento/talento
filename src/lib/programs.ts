export type ProgramCode = "core" | "private" | "elite";

export type ProgramOption = {
  code: ProgramCode;
  name: string;
  label: string;
  price: number;
  internationalPrice: number;
};

export type ProgramPricing = {
  amount: number;
  currency: "NGN" | "USD";
  formatted: string;
};

export const PROGRAMS: ProgramOption[] = [
  {
    code: "core",
    name: "Talento Core Program",
    label: "Talento Core Program (Free)",
    price: 0,
    internationalPrice: 30,
  },
  {
    code: "private",
    name: "Talento Private Program",
    label: "Talento Private Program (N200,000)",
    price: 200000,
    internationalPrice: 150,
  },
  {
    code: "elite",
    name: "Talento Elite Program",
    label: "Talento Elite Program (N750,000)",
    price: 750000,
    internationalPrice: 500,
  },
];

export const OCCUPATIONS = [
  "Undergraduate",
  "Graduate",
  "Youth Corper",
  "Creator",
  "Young Professional",
] as const;

export const REFERRALS = ["Social Media", "Friend", "Google", "Event"] as const;

export const PROGRAM_MAP = Object.fromEntries(
  PROGRAMS.map((program) => [program.code, program])
) as Record<ProgramCode, ProgramOption>;

export function getProgramByCode(code: string | null | undefined) {
  if (!code) return null;
  return PROGRAMS.find((program) => program.code === code) ?? null;
}

export function formatNaira(amount: number) {
  if (amount <= 0) return "Free";
  return `N${amount.toLocaleString("en-NG")}`;
}

export function formatUsd(amount: number) {
  return `$${amount.toLocaleString("en-US")}`;
}

export function isNigerianCountry(country: string | null | undefined) {
  const normalized = String(country ?? "").trim().toLowerCase();
  return normalized === "nigeria" || normalized === "ng";
}

function usesNairaPricing(country: string | null | undefined) {
  return !String(country ?? "").trim() || isNigerianCountry(country);
}

export function getProgramPriceForCountry(
  code: string | null | undefined,
  country: string | null | undefined
): ProgramPricing | null {
  const program = getProgramByCode(code);
  if (!program) return null;

  const useNaira = usesNairaPricing(country);
  const currency = useNaira ? "NGN" : "USD";
  return {
    amount: useNaira ? program.price : program.internationalPrice,
    currency,
    formatted: useNaira
      ? formatNaira(program.price)
      : formatUsd(program.internationalPrice),
  };
}

export function getProgramLabelForCountry(
  program: ProgramOption,
  country: string | null | undefined
) {
  const pricing = getProgramPriceForCountry(program.code, country);
  return `${program.name} (${pricing?.formatted ?? program.label})`;
}

export function isFreeProgram(
  code: string | null | undefined,
  country?: string | null
) {
  const program = getProgramByCode(code);
  if (!program) return false;
  if (country === undefined) return program.price <= 0;

  const pricing = getProgramPriceForCountry(code, country);
  return Boolean(pricing && pricing.amount <= 0);
}

export function requiresPayment(
  code: string | null | undefined,
  country?: string | null
) {
  return !isFreeProgram(code, country);
}

export function requiresCoreOnboarding(user: {
  program?: string | null;
  country?: string | null;
}) {
  return user.program === "core" && isNigerianCountry(user.country);
}

export function hasCompletedRequiredOnboarding(user: {
  program?: string | null;
  country?: string | null;
  onboardingStatus?: string | null;
}) {
  return (
    !requiresCoreOnboarding(user) || user.onboardingStatus === "approved"
  );
}

export function hasSelfPacedLearningAccess(user: {
  program?: string | null;
  country?: string | null;
  paymentStatus?: boolean | null;
  onboardingStatus?: string | null;
}) {
  if (!hasCompletedRequiredOnboarding(user)) return false;
  return isFreeProgram(user.program, user.country) || Boolean(user.paymentStatus);
}

export function hasLiveClassAccess(user: {
  program?: string | null;
  country?: string | null;
  paymentStatus?: boolean | null;
  onboardingStatus?: string | null;
}) {
  if (!hasCompletedRequiredOnboarding(user)) return false;
  return requiresPayment(user.program, user.country) && Boolean(user.paymentStatus);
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
    `Hello Talento, I have made payment for ${programName}. I am sending my proof of payment for confirmation.`
  );

  return `https://wa.me/${sanitized}?text=${message}`;
}
