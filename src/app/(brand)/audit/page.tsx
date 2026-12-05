import type { Metadata } from "next";
import OfferHero, { IncludesGrid, Steps } from "../../../components/brand/OfferHero";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import { Accent } from "../../../components/brand/primitives";
import { AUDIT_CREDIT_WINDOW_DAYS, getOffer } from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Brand Clarity Audit",
  description:
    "A 60-minute session and one-page audit naming the three fixes that stand between you and greatness. ₦25,000, credited toward Brand Build.",
};

const offer = getOffer("audit");

export default function AuditPage() {
  return (
    <>
      <OfferHero
        eyebrow="Brand Clarity Audit · Start here"
        title="See exactly what stands between you and"
        accent="greatness."
        intro="In one focused hour with Precious, you'll know what's holding your brand back and the three moves that change it fastest."
        price={offer.priceLabel}
        priceNote={`One-time · Credited in full toward Brand Build within ${AUDIT_CREDIT_WINDOW_DAYS} days`}
        cta={offer.cta}
        secondary={{ label: "What happens after", href: "/brand-build" }}
      />

      <IncludesGrid
        title={
          <>
            What you <Accent>walk away with.</Accent>
          </>
        }
        items={[
          { name: "A 60-minute strategy session", line: "One-on-one with Precious, online, focused entirely on you." },
          { name: "Your one-page audit", line: "A clear read of your positioning, visibility and value today." },
          { name: "Three priority fixes", line: "The moves that matter most, in the order to make them." },
        ]}
      />

      <Steps
        title={
          <>
            How it <Accent>works.</Accent>
          </>
        }
        steps={[
          { name: "Create your account", line: "Sign up in under a minute and verify your email." },
          { name: "Pay ₦25,000", line: "Secure checkout through Paystack." },
          { name: "Pick your time", line: "Choose a slot from Precious's live calendar." },
          { name: "Get your audit", line: `Your audit lands in your dashboard. Your ${AUDIT_CREDIT_WINDOW_DAYS}-day credit starts then.` },
        ]}
      />

      <Faq
        items={[
          {
            q: "How does the credit work?",
            a: `If you join Brand Build within ${AUDIT_CREDIT_WINDOW_DAYS} days of your audit, the full ₦25,000 comes off your Brand Build fee automatically.`,
          },
          {
            q: "What should I prepare?",
            a: "A short intake form after payment covers everything. Bring your social links and any work you're proud of.",
          },
          {
            q: "Can I reschedule?",
            a: "Yes. Use the link in your booking confirmation to move your session up to 24 hours before it starts.",
          },
        ]}
      />

      <FinalCta />
    </>
  );
}
