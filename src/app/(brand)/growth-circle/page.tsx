import type { Metadata } from "next";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import OfferHero, { IncludesGrid, Steps } from "../../../components/brand/OfferHero";
import { Accent } from "../../../components/brand/primitives";
import { BRAND_BUILD_FREE_CIRCLE_MONTHS, getOffer } from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Growth Circle",
  description:
    "Monthly group coaching, accountability, training and opportunities, with people who are building too. ₦5,000 a month.",
};

const offer = getOffer("growth_circle");

export default function GrowthCirclePage() {
  return (
    <>
      <OfferHero
        eyebrow="Growth Circle · The Ourtalento community"
        title="The room that keeps greatness"
        accent="locked."
        intro="Greatness isn't a moment. It's a habit. The Growth Circle gives you monthly coaching, real accountability and people who are building too."
        price={offer.priceLabel}
        priceNote={`per month · Free for ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months with Brand Build`}
        cta={{ label: "Join the Growth Circle", href: offer.cta.href }}
        secondary={{ label: "Get it free with Brand Build", href: "/brand-build" }}
      />

      <IncludesGrid
        title={
          <>
            What happens <Accent>inside.</Accent>
          </>
        }
        items={[
          { name: "Monthly group coaching", line: "Live sessions with Precious and other coaches on what's working right now." },
          { name: "Accountability", line: "Share what you'll do this week, and show up to say you did it." },
          { name: "Training", line: "New playbooks on positioning, content and monetisation, with replays." },
          { name: "Opportunities", line: "Roles, gigs and collaborations, shared with members first." },
          { name: "Questions answered", line: "Ask the room. Someone here has solved it already." },
          { name: "Your people", line: "A room full of people who refuse to stay small." },
        ]}
      />

      <Steps
        title={
          <>
            In the room <Accent>today.</Accent>
          </>
        }
        steps={[
          { name: "Share your details", line: "Your name, email and WhatsApp number. Takes under a minute." },
          { name: "Pay ₦5,000", line: "Secure checkout with Paystack. No auto-renewal surprises. We email you a link to set up your dashboard." },
          { name: "Introduce yourself", line: "Post your first win or goal in the community feed." },
          { name: "Show up live", line: "RSVP to the next group coaching session and join from your dashboard." },
        ]}
      />

      <Faq
        items={[
          {
            q: "Where does the Growth Circle happen?",
            a: "On the web, inside your Ourtalento dashboard: the community feed, live sessions and replays. It's coming to the Ourtalento app soon, and your membership carries over.",
          },
          {
            q: "Does it renew automatically?",
            a: "No. Each payment adds a month. We'll remind you before your access ends, and you can add a month early without losing any days.",
          },
          {
            q: "I'm doing Brand Build Coaching. Do I need to pay?",
            a: `No. Brand Build clients are in the Circle for all six weeks, plus ${BRAND_BUILD_FREE_CIRCLE_MONTHS} free months after it ends.`,
          },
          {
            q: "Who's in the room?",
            a: "Professionals, emerging talent and founders building their personal brands, plus Precious and the Ourtalento coaches.",
          },
        ]}
      />

      <FinalCta
        title={
          <>
            Your people are <Accent gold={false}>already here.</Accent>
          </>
        }
        body="Join the Growth Circle for ₦5,000 a month. Cancel anytime by simply not renewing."
        ctaLabel="Join the Growth Circle"
        ctaHref={offer.cta.href}
      />
    </>
  );
}
