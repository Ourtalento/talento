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

// The entry offer is Brand Sprint. Its code is still "audit", so payments and
// records from when it was the Brand Audit keep working.
/** Old Brand Audits: their fee was credited in full within this window. */
export const AUDIT_CREDIT_WINDOW_DAYS = 14;
/** Old Brand Audits were one 90-minute session, booked after paying. */
export const AUDIT_SESSIONS = 1;
export const AUDIT_SESSION_MINUTES = 90;
export const SPRINT_WEEKS = 4;
export const SPRINT_COHORT_SIZE = 20;

/**
 * The Brand Sprint cohort taking registrations now. Registration closes at
 * the end of the deadline day in Lagos (midnight, UTC+1); after that the
 * buttons go back to "Join the Next Brand Sprint".
 */
export const SPRINT_COHORT = {
  number: 1,
  startsLabel: "Friday 12 February 2027",
  closesLabel: "Sunday 7 February 2027",
  closesAt: new Date("2027-02-07T23:00:00.000Z"),
  href: "/brand-sprint/cohort-1",
} as const;

export function isSprintCohortOpen(now = new Date()) {
  return now.getTime() < SPRINT_COHORT.closesAt.getTime();
}

/** The Brand Sprint button: register for the open cohort, or join the next one. */
export function getSprintCta(now = new Date()) {
  return isSprintCohortOpen(now)
    ? { label: `Register for Cohort ${SPRINT_COHORT.number}`, href: SPRINT_COHORT.href }
    : getOffer("audit").cta;
}
/** Off Brand Build for anyone who has done a Brand Sprint. */
export const SPRINT_GRADUATE_DISCOUNT = { NGN: 20000, USD: 14 } as const;
export const SPRINT_GRADUATE_DISCOUNT_LABEL = "₦20,000";

/** Brand Build runs six weeks. Clients who started on the old three-month programme keep 12 weeks. */
export const BRAND_BUILD_WEEKS = 6;
export const LEGACY_BRAND_BUILD_WEEKS = 12;
export const BRAND_BUILD_INSTALMENTS = 2;
// Paying in two costs a little more than paying in full (2 × ₦90,000 = ₦180,000).
export const BRAND_BUILD_INSTALMENT = 90000;
export const BRAND_BUILD_INSTALMENT_USD = 62;
export const BRAND_BUILD_FREE_CIRCLE_MONTHS = 3;

export const OFFERS: Offer[] = [
  {
    code: "audit",
    slug: "/brand-sprint",
    stage: "Start here",
    name: "Brand Sprint",
    tagline: "Four weeks to build a clearer, stronger brand.",
    price: 17000,
    priceLabel: "₦17,000",
    priceNote: "One-time payment",
    usdPrice: 12,
    usdPriceLabel: "$12",
    usdPriceNote: "One-time payment",
    summary:
      "A four-week guided brand development experience for startup founders, small business owners and creatives who want to establish a strong brand foundation.",
    includes: [
      "Brand discovery and assessment",
      "Brand identity and positioning",
      "Brand messaging and differentiation",
      "Audience and market understanding",
      "Personal or business brand strategy",
      "Content pillars and content development",
      "Platform and content direction",
      "Creative guidance",
      "A personalised content calendar",
      "Guided implementation",
      "Group accountability and support",
    ],
    outcome:
      "Clarity on your brand, your positioning and messaging, a content direction, and a start on putting it all to work.",
    hook: `Runs in cohorts of ${SPRINT_COHORT_SIZE}. Graduates get ${SPRINT_GRADUATE_DISCOUNT_LABEL} off Brand Build.`,
    cta: { label: "Join the Next Brand Sprint", href: "/start?offer=audit" },
  },
  {
    code: "brand_build",
    slug: "/brand-build",
    stage: "The flagship",
    name: "Brand Build",
    tagline: "Six weeks to a brand that works for you.",
    price: 173000,
    priceLabel: "₦173,000",
    priceNote: "or two instalments of ₦90,000",
    usdPrice: 119,
    usdPriceLabel: "$119",
    usdPriceNote: "or two instalments of $62",
    summary:
      "A personalised, one-on-one brand development experience combining Done-For-You and Done-With-You brand development, for founders, creatives and business owners who want dedicated strategic support to establish, develop and implement a strong personal or business brand.",
    includes: [
      "Comprehensive brand research and diagnosis",
      "Brand identity and positioning",
      "Messaging and differentiation",
      "Personal brand strategy",
      "Content pillars and content development",
      "Platform strategy",
      "Content direction and creative guidance",
      "60-day content calendar",
      "Done-For-You content support",
      "Social media management",
      "One-on-one coaching",
      "Guided implementation",
      "Weekly accountability",
      `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle access`,
    ],
    outcome:
      "A brand with a clear identity, strategy and content direction, already being put to work, with weekly accountability along the way.",
    hook: `Includes ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle, free. Brand Sprint graduates get ${SPRINT_GRADUATE_DISCOUNT_LABEL} off.`,
    cta: { label: "Apply for Brand Build", href: "/start?offer=brand_build" },
    featured: true,
  },
  {
    code: "growth_circle",
    slug: "/growth-circle",
    stage: "Keep growing",
    name: "Growth Circle",
    tagline: "Keep growing. Keep building. Keep showing up.",
    price: 4800,
    priceLabel: "₦4,800",
    priceNote: "per month",
    usdPrice: 3,
    usdPriceLabel: "$3",
    usdPriceNote: "per month",
    summary:
      "A community for creatives, founders and business owners who want continued guidance, accountability, useful connections and opportunities to grow their brands.",
    includes: [
      "Monthly practical training",
      "Brand development sessions",
      "Group consultations",
      "Accountability",
      "Networking and collaboration",
      "Resources and opportunities",
      "The Ourtalento app community",
    ],
    outcome: "A space to keep learning, implementing and developing alongside people who are also building.",
    hook: `Cancel anytime. Every Brand Build client gets ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months free.`,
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

/** An engagement's name: old ones bought as the Brand Audit keep that name. */
export function engagementName(engagement: { offer: string; sprint?: boolean | null; sprintCohort?: number | null }) {
  if (engagement.offer === "audit" && !engagement.sprint) return "Brand Audit";
  if (engagement.offer === "audit" && engagement.sprintCohort) return `Brand Sprint · Cohort ${engagement.sprintCohort}`;
  return getOffer(engagement.offer as OfferCode).name;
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
  /** Weeks in this Brand Build: 6 now, 12 for clients on the old three-month programme. */
  totalWeeks?: number | null;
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
  const weeksPerInstalment = Math.ceil(programmeWeeks(engagement) / count);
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

// Brand Build in three phases: two weeks each (four weeks each on the old
// three-month programme).
/** How many weeks this client's Brand Build runs. */
export function programmeWeeks(engagement?: { totalWeeks?: number | null } | null) {
  return engagement?.totalWeeks || LEGACY_BRAND_BUILD_WEEKS;
}

export function weeksPerPhase(engagement?: { totalWeeks?: number | null } | null) {
  return programmeWeeks(engagement) / BRAND_BUILD_PHASES.length;
}

export const BRAND_BUILD_PHASES = [
  {
    phase: 1,
    title: "Discovery & Foundation",
    line: "We get to understand your brand before building anything.",
    items: [
      "Brand discovery",
      "Comprehensive brand diagnosis",
      "Identity and positioning",
      "Brand messaging and narrative",
      "Audience and market research",
    ],
  },
  {
    phase: 2,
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
    phase: 3,
    title: "Execution & Growth",
    line: "We move from planning to implementation.",
    items: [
      "Guided brand implementation",
      "Content and visibility execution",
      "Weekly accountability",
      "Performance reviews",
      "Strategic feedback and adjustments",
      "Continued growth",
    ],
  },
] as const;

/** The phase (1 to 3) a given week (1-based) falls in. */
export function getBrandBuildPhase(week: number, engagement?: { totalWeeks?: number | null } | null) {
  return Math.min(BRAND_BUILD_PHASES.length, Math.max(1, Math.ceil(week / weeksPerPhase(engagement))));
}

/** "Weeks 3–4" (or "Month 2" on the old three-month programme). */
export function phaseLabel(phase: number, engagement?: { totalWeeks?: number | null } | null) {
  const per = weeksPerPhase(engagement);
  if (programmeWeeks(engagement) === LEGACY_BRAND_BUILD_WEEKS) return `Month ${phase}`;
  return `Weeks ${(phase - 1) * per + 1}–${phase * per}`;
}

/** The weeks of a phase, first and last. */
export function phaseWeeks(phase: number, engagement?: { totalWeeks?: number | null } | null) {
  const per = weeksPerPhase(engagement);
  return { first: (phase - 1) * per + 1, last: phase * per };
}

// What the Brand Build delivers, in order.
export const BRAND_BUILD_DELIVERABLES = [
  { name: "Brand Discovery", line: "A deep understanding of your brand, what you offer, your strengths and the value you bring." },
  { name: "Brand Diagnosis", line: "A comprehensive assessment of your existing brand, identifying gaps, opportunities and areas for improvement." },
  { name: "Positioning & Identity", line: "A clear positioning statement, brand identity and messaging framework that differentiates you." },
  { name: "Brand Strategy", line: "A personalised strategy that defines your audience, direction, objectives and growth opportunities." },
  { name: "Content Strategy", line: "Content pillars, platform direction and a 60-day content calendar designed around your positioning." },
  { name: "Content Development", line: "Content ideas, scripts, messaging and creative direction to help you communicate your brand consistently." },
  { name: "Done-For-You Content & Social Media", line: "Content support and social media management, so your brand stays visible and consistent while we build it." },
  { name: "Guided Implementation", line: "Work alongside our team as we bring your brand strategy to life through practical execution." },
  { name: "Accountability & Growth", line: "Regular check-ins, strategic feedback, progress tracking and adjustments to keep your brand moving." },
  { name: "Growth Circle", line: `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle membership included at no additional cost.` },
] as const;

export const AUDIENCES = [
  {
    name: "Startup Founders",
    line: "You're building something new. We help you establish a clear brand, communicate your value and build a foundation that supports your business.",
  },
  {
    name: "Small Business Owners",
    line: "You have a business, but your brand needs more clarity, consistency and visibility. We help you build a brand that communicates your value and attracts the right customers.",
  },
  {
    name: "Creatives",
    line: "You're good at what you do. Now it's time to position your expertise, showcase your value and create more opportunities through your work.",
  },
] as const;
