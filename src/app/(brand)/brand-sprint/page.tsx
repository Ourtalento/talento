import type { Metadata } from "next";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import OfferHero, { IncludesGrid, Steps } from "../../../components/brand/OfferHero";
import { Accent } from "../../../components/brand/primitives";
import {
  SPRINT_COHORT,
  SPRINT_COHORT_SIZE,
  SPRINT_GRADUATE_DISCOUNT_LABEL,
  getOffer,
  getSprintCta,
  isSprintCohortOpen,
} from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Brand Sprint",
  description:
    "Four weeks to build a clearer, stronger brand. A guided brand development experience for startup founders, small business owners and creatives, in cohorts of 20. ₦17,000.",
};

const offer = getOffer("audit");

// The buttons switch from "Register for Cohort 1" back to "Join the Next Brand
// Sprint" once registration closes, so rebuild the page every 10 minutes.
export const revalidate = 600;

export default function BrandSprintPage() {
  const cohortOpen = isSprintCohortOpen();
  const cta = getSprintCta();
  return (
    <>
      <OfferHero
        eyebrow={
          cohortOpen ? `Brand Sprint · Cohort ${SPRINT_COHORT.number} registration is open` : "Brand Sprint · Start here"
        }
        title="Four weeks to build a clearer, stronger"
        accent="brand."
        intro={`${offer.summary} Work through the Ourtalento brand development framework alongside a cohort of other business owners and creatives.`}
        price={offer.priceLabel}
        priceNote={
          cohortOpen
            ? `One-time payment · Cohort ${SPRINT_COHORT.number} starts ${SPRINT_COHORT.startsLabel}`
            : `One-time payment · Cohorts of ${SPRINT_COHORT_SIZE}`
        }
        usdPrice={offer.usdPriceLabel}
        usdPriceNote={offer.usdPriceNote}
        cta={cta}
        secondary={{ label: "Visit the Brand Doctor first", href: "/brand-doctor" }}
      />

      <IncludesGrid
        title={
          <>
            What you&apos;ll <Accent>get.</Accent>
          </>
        }
        items={[
          { name: "Brand discovery and assessment", line: "Understand where your brand stands today, and what it needs." },
          { name: "Brand identity and positioning", line: "Get clear on who you are, who you serve and why you're the one." },
          { name: "Messaging and differentiation", line: "Describe your value so the right people get it, and want it." },
          { name: "Audience and market understanding", line: "Know the people you're building for and the market you're in." },
          { name: "Personal or business brand strategy", line: "A practical direction for your brand, personal or business." },
          { name: "Content pillars and development", line: "What to talk about, and how to turn it into content." },
          { name: "Platform and content direction", line: "Where to show up, and what to put there." },
          { name: "Creative guidance", line: "Direction on how your brand looks and feels." },
          { name: "A personalised content calendar", line: "A plan you can follow from the first week." },
          { name: "Guided implementation", line: "Start putting what you learn to work, with guidance." },
          { name: "Group accountability and support", line: "A cohort building alongside you, keeping you on track." },
        ]}
        outcome="Over four weeks, you'll gain clarity on your brand, develop your positioning and messaging, build your content direction and begin implementing what you've learned."
      />

      <Steps
        title={
          <>
            How it <Accent>works.</Accent>
          </>
        }
        steps={[
          { name: "Join a cohort", line: `Brand Sprint runs in cohorts of ${SPRINT_COHORT_SIZE} participants. Pay ${offer.priceLabel} to take your place.` },
          { name: "Learn and practise", line: "Learn, and work through practical exercises with guidance each week." },
          { name: "Do the work", line: "Execute your brand activities as you go, not just plan them." },
          { name: "Stay accountable", line: "Your cohort and our team keep you accountable throughout the four weeks." },
        ]}
      />

      <Faq
        items={[
          {
            q: "What happens after Brand Sprint?",
            a: `At the end of the programme, you can continue your brand development through one-on-one Brand Build, with ${SPRINT_GRADUATE_DISCOUNT_LABEL} off the programme fee. Or join Growth Circle to receive continued guidance, community support and accountability as you implement what you've learned.`,
          },
          {
            q: "Who is Brand Sprint for?",
            a: "Startup founders, small business owners and creatives who want to establish a strong brand foundation.",
          },
          {
            q: "When does the next cohort start?",
            a: cohortOpen
              ? `Cohort ${SPRINT_COHORT.number} starts on ${SPRINT_COHORT.startsLabel}. Registration closes at the end of ${SPRINT_COHORT.closesLabel}. After you pay, we send your joining details by email and WhatsApp.`
              : "After you pay, we add you to the next cohort and send your start date and joining details by email and WhatsApp.",
          },
          {
            q: "What is the difference between Brand Sprint and Brand Build?",
            a: `Brand Sprint is a four-week group programme for up to ${SPRINT_COHORT_SIZE} participants. You'll work through our brand development framework, receive guidance and stay accountable alongside other founders and creatives. Brand Build is a six-week, one-on-one experience for people who want more personalised attention, dedicated strategy and hands-on support with developing their brands.`,
          },
        ]}
      />

      <FinalCta
        title={
          <>
            Build a clearer, stronger brand <Accent gold={false}>in four weeks.</Accent>
          </>
        }
        body={
          cohortOpen
            ? `Cohort ${SPRINT_COHORT.number} starts on ${SPRINT_COHORT.startsLabel}. Register by ${SPRINT_COHORT.closesLabel}. ${offer.priceLabel}, one-time payment.`
            : `Join the next cohort of up to ${SPRINT_COHORT_SIZE} founders, business owners and creatives. ${offer.priceLabel}, one-time payment.`
        }
        ctaLabel={cta.label}
        ctaHref={cta.href}
      />
    </>
  );
}
