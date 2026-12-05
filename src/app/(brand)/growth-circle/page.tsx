import type { Metadata } from "next";
import OfferHero, { IncludesGrid } from "../../../components/brand/OfferHero";
import LeadForm from "../../../components/brand/LeadForm";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";
import { BRAND_BUILD_FREE_CIRCLE_MONTHS, getOffer } from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Growth Circle",
  description:
    "Monthly group coaching, accountability, training and opportunities. Launching soon in the Ourtalento app.",
};

const offer = getOffer("growth_circle");

export default function GrowthCirclePage() {
  return (
    <>
      <OfferHero
        eyebrow="Growth Circle · Coming to the Ourtalento app"
        title="The room that keeps greatness"
        accent="locked."
        intro="Greatness isn't a moment. It's a habit. The Growth Circle gives you monthly coaching, real accountability and people who are building too."
        price={offer.priceLabel}
        priceNote={`per month · Free for ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months with Brand Build`}
        cta={{ label: "Join the waitlist", href: "#waitlist" }}
        secondary={{ label: "Get it free with Brand Build", href: "/brand-build" }}
      />

      <IncludesGrid
        title={
          <>
            What happens <Accent>inside.</Accent>
          </>
        }
        items={[
          { name: "Monthly group coaching", line: "Live sessions with Precious on what's working right now." },
          { name: "Accountability", line: "Weekly check-ins that keep you showing up." },
          { name: "Training", line: "New playbooks on positioning, content and monetisation." },
          { name: "Opportunities", line: "Roles, gigs and collaborations, shared with members first." },
          { name: "Group consults", line: "Bring your challenge, leave with a next step." },
          { name: "Your people", line: "A room full of people who refuse to stay small." },
        ]}
      />

      <section id="waitlist" className="scroll-mt-24 py-24 sm:py-32">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <Eyebrow>Waitlist</Eyebrow>
            <h2 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">
              Be first in <Accent>the room.</Accent>
            </h2>
            <p className="mt-6 max-w-md text-lg text-ash">
              The Growth Circle launches in the Ourtalento app. Join the waitlist and
              we&apos;ll tell you the moment the doors open.
            </p>
          </div>
          <LeadForm
            subject="Growth Circle waitlist"
            submitLabel="Join the waitlist"
            successTitle="You're on the list."
            successBody="We'll email you as soon as the Growth Circle opens in the Ourtalento app."
            fields={[
              { name: "fullName", label: "Full name", required: true, placeholder: "Ada Obi" },
              { name: "email", label: "Email", type: "email", required: true, placeholder: "ada@example.com" },
              { name: "whatsapp", label: "WhatsApp number", type: "tel", placeholder: "+234 801 234 5678" },
              {
                name: "stage",
                label: "Which best describes you?",
                type: "select",
                options: ["Professional", "Emerging talent / student", "Founder"],
              },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
