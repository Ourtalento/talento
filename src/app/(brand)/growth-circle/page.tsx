import type { Metadata } from "next";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import OfferHero, { IncludesGrid, Steps } from "../../../components/brand/OfferHero";
import { Accent } from "../../../components/brand/primitives";
import { BRAND_BUILD_FREE_CIRCLE_MONTHS, getOffer } from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Growth Circle",
  description:
    "A community for people committed to developing themselves, building their personal brands and creating opportunities. Monthly training, group consultations, accountability and networking. ₦4,800 a month.",
};

const offer = getOffer("growth_circle");

export default function GrowthCirclePage() {
  return (
    <>
      <OfferHero
        eyebrow="Growth Circle · The Ourtalento community"
        title="The room that keeps greatness"
        accent="locked."
        intro={offer.summary}
        price={offer.priceLabel}
        priceNote={`per month · Free for ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months with Brand Build`}
        usdPrice={offer.usdPriceLabel}
        usdPriceNote={offer.usdPriceNote}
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
          { name: "Monthly practical training", line: "Hands-on sessions on positioning, content and growth, with replays." },
          { name: "Personal development sessions", line: "Grow the person behind the brand, not just the brand." },
          { name: "Personal branding education", line: "Learn how to build, position and communicate your brand with intent." },
          { name: "Group consultations", line: "Bring your questions and get direct feedback in a group setting." },
          { name: "Accountability", line: "Share what you'll do, and show up to say you did it." },
          { name: "Networking and collaboration", line: "Meet people who are building too, and build together." },
          { name: "Resources and opportunities", line: "Tools, templates, roles, gigs and collaborations, shared with members first." },
        ]}
        outcome={offer.outcome}
      />

      <Steps
        title={
          <>
            In the room <Accent>today.</Accent>
          </>
        }
        steps={[
          { name: "Share your details", line: "Your name, email and WhatsApp number. Takes under a minute." },
          { name: "Pay ₦4,800", line: "Secure checkout with Paystack. No auto-renewal surprises. We email you a link to set up your dashboard." },
          { name: "Introduce yourself", line: "Post your first win or goal in the community feed." },
          { name: "Show up live", line: "RSVP to the next training or group session and join from your dashboard." },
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
            q: "I'm on Brand Build. Do I need to pay?",
            a: `No. You're in the Circle throughout your Brand Build, and it includes ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle membership at no additional cost.`,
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
        body="Join the Growth Circle for ₦4,800 a month. Cancel anytime by simply not renewing."
        ctaLabel="Join the Growth Circle"
        ctaHref={offer.cta.href}
      />
    </>
  );
}
