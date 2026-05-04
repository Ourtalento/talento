export type ProgramCode = "core" | "private" | "elite";

export type ProgramOption = {
  code: ProgramCode;
  name: string;
  label: string;
  price: number;
};

export const PROGRAMS: ProgramOption[] = [
  {
    code: "core",
    name: "Talento Core Free Plan",
    label: "Talento Core Free Plan (Free)",
    price: 0,
  },
  {
    code: "private",
    name: "Talento Private Program",
    label: "Talento Private Program (N200,000)",
    price: 200000,
  },
  {
    code: "elite",
    name: "Talento Elite Program",
    label: "Talento Elite Program (N750,000)",
    price: 750000,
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

export function isFreeProgram(code: string | null | undefined) {
  const program = getProgramByCode(code);
  return Boolean(program && program.price <= 0);
}

export function requiresPayment(code: string | null | undefined) {
  return !isFreeProgram(code);
}

export function hasSelfPacedLearningAccess(user: {
  program?: string | null;
  paymentStatus?: boolean | null;
}) {
  return isFreeProgram(user.program) || Boolean(user.paymentStatus);
}

export function hasLiveClassAccess(user: {
  program?: string | null;
  paymentStatus?: boolean | null;
}) {
  return requiresPayment(user.program) && Boolean(user.paymentStatus);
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
