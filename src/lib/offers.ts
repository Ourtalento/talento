// Single source of truth for the consulting offers (Nigeria).
// Marketing pages, checkout and the dashboards all read from here.

export type OfferCode = "audit" | "brand_build" | "growth_circle";

export type Offer = {
  code: OfferCode;
  slug: string;
  stage: string;
  name: string;
  tagline: string;
  /** Naira price, charged to everyone outside dollar countries. */
  price: number;
  priceLabel: string;
  priceNote: string;
  /** Dollar price, shown and charged only in countries that use the US dollar. */
  usdPrice: number;
  usdPriceLabel: string;
  usdPriceNote: string;
  summary: string;
  includes: string[];
  outcome: string;
  hook: string;
  cta: { label: string; href: string };
  featured?: boolean;
};

export const NAIRA = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

/** Offers are sold in naira, or in US dollars to visitors from dollar countries. */
export type OfferCurrency = "NGN" | "USD";

export const DOLLAR = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "₦24,700" or "$12" (cents only when there are any). */
export function formatOfferMoney(amount: number, currency: OfferCurrency = "NGN") {
  return currency === "USD" ? DOLLAR.format(amount) : NAIRA.format(amount);
}

/** Naira in whole naira, dollars to the cent. */
export function roundOfferMoney(amount: number, currency: OfferCurrency = "NGN") {
  return currency === "USD" ? Math.round(amount * 100) / 100 : Math.round(amount);
}

/**
 * Cookie the proxy sets for visitors in countries that use the US dollar, so
 * the marketing pages can show dollar prices. Display only: what we charge is
 * always worked out on the server from the visitor's country.
 */
export const USD_COOKIE = "ot_usd";

export function asOfferCurrency(value: unknown): OfferCurrency {
  return value === "USD" ? "USD" : "NGN";
}

export const AUDIT_CREDIT_WINDOW_DAYS = 14;
export const AUDIT_SESSIONS = 1;
export const AUDIT_SESSION_MINUTES = 90;
export const BRAND_BUILD_MONTHS = 3;
export const BRAND_BUILD_INSTALMENTS = 3;
// Paying monthly costs slightly more than paying in full (3 × ₦155,000 = ₦465,000).
export const BRAND_BUILD_INSTALMENT = 155000;
export const BRAND_BUILD_INSTALMENT_USD = 120;
export const BRAND_BUILD_FREE_CIRCLE_MONTHS = 3;

export const OFFERS: Offer[] = [
  {
    code: "audit",
    slug: "/audit",
    stage: "Start here",
    name: "Brand Audit",
    tagline: "See exactly what stands between you and greatness.",
    price: 24700,
    priceLabel: "₦24,700",
    priceNote: "One-time payment",
    usdPrice: 12,
    usdPriceLabel: "$12",
    usdPriceNote: "One-time payment",
    summary: `A focused ${AUDIT_SESSION_MINUTES}-minute session for people who have a personal brand or want to build one but need clarity on their direction.`,
    includes: [
      "Personal/business brand assessment",
      "Identity and positioning review",
      "Messaging assessment",
      "Content and visibility review",
      "Identification of gaps and opportunities",
      "Personalised recommendations",
      `Fee credited in full to Brand Build if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days`,
    ],
    outcome:
      "A clear understanding of where your brand stands, what needs to change and, step by step, how to change it.",
    hook: `100% credited toward Brand Build if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days.`,
    cta: { label: "Book your Brand Audit", href: "/start?offer=audit" },
  },
  {
    code: "brand_build",
    slug: "/brand-build",
    stage: "The flagship",
    name: "Brand Build",
    tagline: "Three months to build a brand that stands out.",
    price: 463000,
    priceLabel: "₦463,000",
    priceNote: "or ₦155,000 monthly",
    usdPrice: 355,
    usdPriceLabel: "$355",
    usdPriceNote: "or $120 monthly",
    summary:
      "Three months of personalised brand development, combining hands-on strategy, creative execution and one-on-one coaching to take your personal brand from an idea or existing presence to a clearly positioned and consistently executed brand.",
    includes: [
      "Comprehensive brand research and audit",
      "Brand identity and positioning",
      "Messaging and differentiation",
      "Personal brand strategy",
      "Content pillars and content development",
      "A month of done-for-you content, then a month where you execute with our guidance",
      "3 months of social media management",
      "60-day content calendar",
      "Content direction and creative guidance",
      "One-on-one coaching",
      "Guided implementation",
      "Weekly accountability",
      `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle`,
    ],
    outcome:
      "A developed personal brand with a clear strategy, content direction and practical implementation experience.",
    hook: `Includes ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle, free.`,
    cta: { label: "Start Brand Build", href: "/start?offer=brand_build" },
    featured: true,
  },
  {
    code: "growth_circle",
    slug: "/growth-circle",
    stage: "Stay great",
    name: "Growth Circle",
    tagline: "The room that keeps greatness locked.",
    price: 4800,
    priceLabel: "₦4,800",
    priceNote: "per month",
    usdPrice: 3,
    usdPriceLabel: "$3",
    usdPriceNote: "per month",
    summary:
      "A community for people committed to developing themselves, building their personal brands and creating opportunities.",
    includes: [
      "Monthly practical training",
      "Personal development sessions",
      "Personal branding education",
      "Group consultations",
      "Accountability",
      "Networking and collaboration",
      "Resources and opportunities",
    ],
    outcome: "Consistent development, learning, accountability and community.",
    hook: "Cancel anytime. Coming to the Ourtalento app soon.",
    cta: { label: "Join the Growth Circle", href: "/start?offer=growth_circle" },
  },
];

/**
 * Growth Circle paid a year at a time: 12 months at the monthly price, 15% off.
 * ₦57,600 → ₦48,960; $36 → $30 (rounded down from $30.60).
 */
export const CIRCLE_YEARLY = {
  months: 12,
  discountPercent: 15,
  NGN: { price: 48960, listPrice: 57600 },
  USD: { price: 30, listPrice: 36 },
} as const;

export type CircleCycle = "monthly" | "yearly";

/** Months a Growth Circle payment covers, and what it costs before and after any discount. */
export function getCirclePrice(cycle: CircleCycle, currency: OfferCurrency = "NGN") {
  if (cycle === "yearly") {
    const { price, listPrice } = CIRCLE_YEARLY[currency];
    return { months: CIRCLE_YEARLY.months, price, listPrice };
  }
  const price = getOfferPrice("growth_circle", currency);
  return { months: 1, price, listPrice: price };
}

export function getOffer(code: OfferCode) {
  return OFFERS.find((offer) => offer.code === code)!;
}

export function getOfferPrice(code: OfferCode, currency: OfferCurrency = "NGN") {
  const offer = getOffer(code);
  return currency === "USD" ? offer.usdPrice : offer.price;
}

export function getOfferPriceLabel(code: OfferCode, currency: OfferCurrency = "NGN") {
  const offer = getOffer(code);
  return currency === "USD"
    ? { label: offer.usdPriceLabel, note: offer.usdPriceNote }
    : { label: offer.priceLabel, note: offer.priceNote };
}

/** One monthly Brand Build payment. */
export function getBrandBuildInstalment(currency: OfferCurrency = "NGN") {
  return currency === "USD" ? BRAND_BUILD_INSTALMENT_USD : BRAND_BUILD_INSTALMENT;
}

// ---- Brand Build instalments -------------------------------------------
// Pure helpers, safe to use in client components.

type InstalmentPlan = {
  plan?: string | null;
  instalmentCount?: number | null;
  instalmentsPaid?: number | null;
  totalPrice?: number | null;
  currency?: string | null;
};

// Brand Builds bought before the switch to monthly payments were split in two.
const LEGACY_INSTALMENT_COUNT = 2;
export const BRAND_BUILD_INSTALMENT_INTERVAL_DAYS = 30;

/** How many payments this engagement is split into (1 when paid in full). */
export function getInstalmentCount(engagement: InstalmentPlan) {
  if (engagement.plan !== "instalments") return 1;
  return engagement.instalmentCount || LEGACY_INSTALMENT_COUNT;
}

/** The amount of each instalment. */
export function getInstalmentAmount(engagement: InstalmentPlan) {
  return roundOfferMoney(
    (engagement.totalPrice ?? 0) / getInstalmentCount(engagement),
    asOfferCurrency(engagement.currency)
  );
}

/** The instalment the client owes next, or null when nothing is owed. */
export function getNextInstalmentNumber(engagement: InstalmentPlan) {
  const paid = engagement.instalmentsPaid ?? 0;
  if (engagement.plan !== "instalments" || paid < 1 || paid >= getInstalmentCount(engagement)) return null;
  return paid + 1;
}

/** Instalments that must be paid before a client can move on to this programme week. */
export function getInstalmentsNeededForWeek(engagement: InstalmentPlan, week: number) {
  const count = getInstalmentCount(engagement);
  const weeksPerInstalment = Math.ceil(BRAND_BUILD_TOTAL_WEEKS / count);
  return Math.min(count, Math.max(1, Math.ceil(week / weeksPerInstalment)));
}

export function isWeekLocked(engagement: InstalmentPlan, week: number) {
  return getInstalmentsNeededForWeek(engagement, week) > (engagement.instalmentsPaid ?? 0);
}

// The four pillars that make greatness inevitable.
export const PILLARS = [
  {
    key: "identity",
    name: "Identity",
    line: "Know exactly who you are and what you stand for.",
    detail:
      "Clear positioning, so the right people instantly understand why you're the one.",
  },
  {
    key: "visibility",
    name: "Visibility",
    line: "Be seen by the people who matter.",
    detail:
      "Content pillars and a plan that put your work where opportunities are decided.",
  },
  {
    key: "value",
    name: "Value",
    line: "Turn what you know into what you're paid for.",
    detail:
      "Messaging and offers that make your talent easy to choose and easy to pay.",
  },
  {
    key: "accountability",
    name: "Accountability",
    line: "Keep showing up until it's undeniable.",
    detail:
      "Weekly check-ins and a community that won't let you shrink back.",
  },
] as const;

// TODO(copy): replace with Precious's official T.R.U.E. Method™ definitions.
export const TRUE_METHOD = [
  { letter: "T", word: "Truth", line: "Uncover who you really are and the value only you carry." },
  { letter: "R", word: "Relevance", line: "Position that truth for the people and rooms that need it." },
  { letter: "U", word: "Undeniable", line: "Show up consistently until your work can't be ignored." },
  { letter: "E", word: "Exchange", line: "Turn attention into opportunities, clients and income." },
] as const;

// Brand Build, month by month. Weekly check-ins run across all three months.
export const BRAND_BUILD_WEEKS_PER_MONTH = 4;
export const BRAND_BUILD_TOTAL_WEEKS = BRAND_BUILD_MONTHS * BRAND_BUILD_WEEKS_PER_MONTH;

export const BRAND_BUILD_PHASES = [
  {
    month: 1,
    title: "Discovery & Foundation",
    line: "We get to understand you before we build anything.",
    items: [
      "Personal brand discovery",
      "Comprehensive brand audit",
      "Identity and positioning",
      "Brand messaging and narrative",
      "Audience and market research",
    ],
  },
  {
    month: 2,
    title: "Strategy & Development",
    line: "We turn your identity and positioning into a practical brand strategy.",
    items: [
      "Brand strategy development",
      "Content pillars and direction",
      "Platform strategy",
      "Content development",
      "Visual and creative direction",
      "60-day content calendar",
    ],
  },
  {
    month: 3,
    title: "Execution & Growth",
    line: "We move from planning to implementation.",
    items: [
      "Guided brand implementation",
      "Content and visibility execution",
      "Weekly accountability",
      "Performance reviews",
      "Strategic feedback and adjustments",
      "Continued growth roadmap",
    ],
  },
] as const;

/** The month of Brand Build a given week (1-based) falls in. */
export function getBrandBuildMonth(week: number) {
  return Math.min(BRAND_BUILD_MONTHS, Math.max(1, Math.ceil(week / BRAND_BUILD_WEEKS_PER_MONTH)));
}

// What the Brand Build delivers, in order.
export const BRAND_BUILD_DELIVERABLES = [
  { name: "Brand Discovery", line: "A deep understanding of who you are, what you offer, your strengths and the value you bring." },
  { name: "Brand Audit", line: "A comprehensive assessment of your existing brand, identifying gaps, opportunities and areas for improvement." },
  { name: "Positioning & Identity", line: "A clear positioning statement, brand identity and messaging framework that differentiates you." },
  { name: "Brand Strategy", line: "A personalised strategy that defines your audience, direction, objectives and growth opportunities." },
  { name: "Content Strategy", line: "Content pillars, platform direction and a 60-day content calendar designed around your positioning." },
  { name: "Content Development", line: "Content ideas, scripts, messaging and creative direction to help you communicate your brand consistently." },
  { name: "Social Media Management", line: "We manage your social media for the full three months, so your brand stays visible and consistent while we build it." },
  { name: "Guided Implementation", line: "Work alongside our team as we bring your brand strategy to life through practical execution." },
  { name: "Accountability & Growth", line: "Regular check-ins, strategic feedback, progress tracking and adjustments to keep your brand moving." },
  { name: "Growth Circle", line: `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle membership included at no additional cost.` },
] as const;

export const AUDIENCES = [
  {
    name: "Professionals",
    line: "You're good at what you do. Now let the right rooms know it, and pay for it.",
  },
  {
    name: "Emerging talent",
    line: "Students and early-career creatives building a name before the world catches up.",
  },
  {
    name: "Founders",
    line: "Your brand is your best salesperson. We make it sell your business.",
  },
] as const;
