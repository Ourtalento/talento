export const PERSONAL_BRANDING_WORKSHOP = {
  slug: "personal-branding-workshop",
  name: "The Personal Branding Workshop",
  amount: 13_000,
  currency: "NGN" as const,
  dateLabel: "October 2026",
  location: "Asaba, Delta State, Nigeria",
  isCompleted: true,
  image: "/images/events/personal-branding-workshop.webp",
  description:
    "A one-day practical workshop for young entrepreneurs and creatives in Asaba to clarify their personal brand, position themselves clearly, improve their online presence, create useful content, and leave with a practical 30-day action plan.",
  positioning:
    "You already have something to offer. This workshop will help you turn it into a visible personal brand.",
  principle: "DON’T JUST LEARN. BUILD.",
  coreObjectives: [
    "Understand what you want to be known for.",
    "Define a clear personal brand position.",
    "Improve your online profile and bio.",
    "Identify 3–5 content pillars and practical content ideas.",
    "Create your first piece of content during the workshop.",
    "Leave with a practical 30-day personal-brand action plan.",
  ],
  audience: [
    "Young entrepreneurs and business owners",
    "Designers, photographers, videographers and other creatives",
    "Fashion, beauty, food and lifestyle entrepreneurs",
    "Freelancers, coaches and consultants",
    "Young professionals and students building a skill or business",
  ],
} as const;

export type PersonalBrandingWorkshop = typeof PERSONAL_BRANDING_WORKSHOP;
