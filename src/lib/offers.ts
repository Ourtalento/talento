// Single source of truth for the consulting offers (Nigeria).
// Marketing pages, checkout and the dashboards all read from here.

export type OfferCode = "audit" | "brand_build" | "growth_circle";

export type Offer = {
  code: OfferCode;
  slug: string;
  stage: string;
  name: string;
  tagline: string;
  price: number;
  priceLabel: string;
  priceNote: string;
  summary: string;
  includes: string[];
  hook: string;
  cta: { label: string; href: string };
  featured?: boolean;
};

export const NAIRA = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

export const AUDIT_CREDIT_WINDOW_DAYS = 14;
export const AUDIT_SESSIONS = 2;
export const BRAND_BUILD_INSTALMENT = 95000;
export const BRAND_BUILD_FREE_CIRCLE_MONTHS = 3;

export const OFFERS: Offer[] = [
  {
    code: "audit",
    slug: "/audit",
    stage: "Start here",
    name: "Brand Clarity Audit",
    tagline: "See exactly what stands between you and greatness.",
    price: 25000,
    priceLabel: "₦25,000",
    priceNote: "One-time",
    summary:
      "A focused 60-minute session with Precious and brand audit. Get a clear direction on your next 3 steps.",
    includes: [
      "60-minute 1:1 strategy session (twice)",
      "Clear direction on your next 3 steps",
      "All your brand problems fixed",
      `Fee credited in full to Brand Build if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days`,
    ],
    hook: `100% credited toward Brand Build Coaching if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days.`,
    cta: { label: "Book your Brand Audit", href: "/start?offer=audit" },
  },
  {
    code: "brand_build",
    slug: "/brand-build",
    stage: "The transformation",
    name: "Brand Build Coaching",
    tagline: "Six weeks that lock greatness in.",
    price: 180000,
    priceLabel: "₦180,000",
    priceNote: "or 2 × ₦95,000",
    summary:
      "Six weeks of one-on-one coaching built to take your brand from wherever it is now to 7x where you desire, with a clear understanding and blueprint.",
    includes: [
      "Clear understanding and insight on what brand you're building",
      "6 weeks of 1:1 strategy with weekly accountability",
      "Positioning and messaging framework",
      "Content pillars and a 30-day content plan",
      "A 90-day roadmap",
      "Founder track: offer design and monetisation in weeks 5–6",
      `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle included`,
    ],
    hook: `Includes ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle, free.`,
    cta: { label: "Start Brand Build Coaching", href: "/start?offer=brand_build" },
    featured: true,
  },
  {
    code: "growth_circle",
    slug: "/growth-circle",
    stage: "Stay great",
    name: "Growth Circle",
    tagline: "The room that keeps greatness locked.",
    price: 5000,
    priceLabel: "₦5,000",
    priceNote: "per month",
    summary:
      "Monthly group coaching, accountability, training and opportunities, with people who are building too.",
    includes: [
      "Monthly group coaching with Precious and other coaches",
      "Accountability check-ins",
      "Training and live sessions",
      "Opportunities shared first with members",
    ],
    hook: "Cancel anytime. Coming to the Ourtalento app soon.",
    cta: { label: "Join the Growth Circle", href: "/start?offer=growth_circle" },
  },
];

export function getOffer(code: OfferCode) {
  return OFFERS.find((offer) => offer.code === code)!;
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

export const BRAND_BUILD_WEEKS = [
  { week: 1, title: "Discovery", outcome: "Your story, strengths and the value only you carry.", founder: false },
  { week: 2, title: "Positioning", outcome: "A positioning statement that makes you the obvious choice.", founder: false },
  { week: 3, title: "Messaging", outcome: "The words that make people get it, and want it.", founder: false },
  { week: 4, title: "Visibility system", outcome: "Content pillars and your 30-day content plan.", founder: false },
  { week: 5, title: "Value and offers", outcome: "What you sell, who buys it and how. Founders design their offer.", founder: true },
  { week: 6, title: "The 90-day roadmap", outcome: "A clear plan, and the accountability to execute it.", founder: true },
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
