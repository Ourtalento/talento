import type { Metadata } from "next";
import OfferHero, { IncludesGrid, Steps } from "../../../components/brand/OfferHero";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import { Accent } from "../../../components/brand/primitives";
import { AUDIT_CREDIT_WINDOW_DAYS, getOffer } from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Brand Clarity Audit",
  description:
    "Two 60-minute strategy sessions with Precious and a brand audit that gives you clear direction on your next 3 steps. ₦25,000, credited toward Brand Build Coaching.",
};

const offer = getOffer("audit");

export default function AuditPage() {
  return (
    <>
      <OfferHero
        eyebrow="Brand Clarity Audit · Start here"
        title="See exactly what stands between you and"
        accent="greatness."
        intro={offer.summary}
        price={offer.priceLabel}
        priceNote={`One-time · Credited in full to Brand Build if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days`}
        cta={offer.cta}
      />

      <IncludesGrid
        title={
          <>
            What you <Accent>walk away with.</Accent>
          </>
        }
        items={[
          { name: "60-minute 1:1 strategy session (twice)", line: "Two focused sessions with Precious over two weeks, online and all about you." },
          { name: "Clear direction on your next 3 steps", line: "The moves that matter most, in the order to make them." },
          { name: "All your brand problems fixed", line: "A clear read of your positioning, visibility and value, and what to change." },
          { name: "Fee credited to Brand Build", line: `Your ₦25,000 comes off Brand Build Coaching in full if you sign up within ${AUDIT_CREDIT_WINDOW_DAYS} days of your first session.` },
        ]}
      />

      <Steps
        title={
          <>
            How it <Accent>works.</Accent>
          </>
        }
        steps={[
          { name: "Share your details", line: "Your name, email and WhatsApp number. No account needed yet." },
          { name: "Pay ₦25,000", line: "Secure checkout through Paystack." },
          { name: "Book your sessions", line: "Your booking link arrives by email with your receipt. Pick two times with Precious." },
          { name: "Get your direction", line: `Your audit lands in your dashboard. Your ${AUDIT_CREDIT_WINDOW_DAYS}-day credit starts after your first session.` },
        ]}
      />

      <Faq
        items={[
          {
            q: "How does the credit work?",
            a: `If you sign up for Brand Build Coaching within ${AUDIT_CREDIT_WINDOW_DAYS} days of your first audit session, the full ₦25,000 comes off your Brand Build fee automatically.`,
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
