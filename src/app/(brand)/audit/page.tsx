import type { Metadata } from "next";
import OfferHero, { IncludesGrid, Steps } from "../../../components/brand/OfferHero";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import { Accent } from "../../../components/brand/primitives";
import { AUDIT_CREDIT_WINDOW_DAYS, AUDIT_SESSION_MINUTES, getOffer } from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Book Brand Audit",
  description: `A focused ${AUDIT_SESSION_MINUTES}-minute Brand Audit for people who have a personal brand or want to build one but need clarity on their direction. ₦24,700, credited in full toward Brand Build.`,
};

const offer = getOffer("audit");

export default function AuditPage() {
  return (
    <>
      <OfferHero
        eyebrow="Brand Audit · Start here"
        title="See exactly what stands between you and"
        accent="greatness."
        intro={offer.summary}
        price={offer.priceLabel}
        usdPrice={offer.usdPriceLabel}
        usdPriceNote={offer.usdPriceNote}
        priceNote={`One-time payment · Credited in full to Brand Build if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days`}
        cta={offer.cta}
      />

      <IncludesGrid
        title={
          <>
            What we <Accent>look at.</Accent>
          </>
        }
        items={[
          { name: "Personal/business brand assessment", line: "An honest read of your brand as it stands today, personal or business." },
          { name: "Identity and positioning review", line: "Who you are, who you serve, and whether people can tell." },
          { name: "Messaging assessment", line: "Whether the way you describe your work makes people get it, and want it." },
          { name: "Content and visibility review", line: "What you put out, where it shows up, and whether it's reaching the right people." },
          { name: "Gaps and opportunities", line: "What's holding your brand back, and the openings you're not using yet." },
          { name: "Personalised recommendations", line: "Clear, specific next moves for your brand, not generic advice." },
        ]}
        outcome={offer.outcome}
      />

      <Steps
        title={
          <>
            How it <Accent>works.</Accent>
          </>
        }
        steps={[
          { name: "Share your details", line: "Your name, email and WhatsApp number. No account needed yet." },
          { name: "Pay ₦24,700", line: "Secure checkout through Paystack." },
          { name: "Book your session", line: `Your booking link arrives by email with your receipt. Pick a time for your ${AUDIT_SESSION_MINUTES}-minute session.` },
          { name: "Get your direction", line: `Your audit lands in your dashboard. Your ${AUDIT_CREDIT_WINDOW_DAYS}-day Brand Build credit starts after your session.` },
        ]}
      />

      <Faq
        items={[
          {
            q: "How does the credit work?",
            a: `If you sign up for Brand Build within ${AUDIT_CREDIT_WINDOW_DAYS} days of your audit session, the full audit fee comes off your Brand Build fee automatically.`,
          },
          {
            q: "Who is the Brand Audit for?",
            a: "People who have a personal brand or want to build one, but need clarity on their direction.",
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
