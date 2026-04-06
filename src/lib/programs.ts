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
    name: "Talento Core Program",
    label: "Talento Core Program (N45,000)",
    price: 45000,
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
  return `N${amount.toLocaleString("en-NG")}`;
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
