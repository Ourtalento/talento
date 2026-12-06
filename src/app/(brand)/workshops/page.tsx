import type { Metadata } from "next";
import { GraduationCap, Building2, HeartHandshake, Users } from "lucide-react";
import OfferHero, { Steps } from "../../../components/brand/OfferHero";
import LeadForm from "../../../components/brand/LeadForm";
import { Reveal } from "../../../components/brand/motion";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "Talent to Value Workshops",
  description:
    "Personal brand workshops for universities, student unions, NGOs and companies, built on the T.R.U.E. Method™.",
};

const AUDIENCES = [
  { icon: GraduationCap, name: "Universities", line: "Graduates who leave knowing their value and how to show it." },
  { icon: Users, name: "Student unions", line: "High-energy sessions that turn ambition into a plan." },
  { icon: HeartHandshake, name: "NGOs and programmes", line: "Give your cohorts the visibility to access opportunity." },
  { icon: Building2, name: "Companies", line: "Teams who represent your brand and their own with confidence." },
];

export default function WorkshopsPage() {
  return (
    <>
      <OfferHero
        eyebrow="Talent to Value workshops · For institutions"
        title="Turn your people's talent into"
        accent="value."
        intro="Interactive workshops built on the T.R.U.E. Method™. Your people leave clear on who they are, visible to the right audience and ready to create value."
        cta={{ label: "Request a proposal", href: "#enquire" }}
        aside={
          <div className="rounded-[2rem] bg-ink-900/80 p-8 ring-1 ring-white/10 backdrop-blur-xl">
            <p className="text-xs uppercase tracking-[0.2em] text-smoke">Format</p>
            <p className="mt-4 font-display text-3xl font-semibold text-bone">Half-day to multi-week</p>
            <p className="mt-3 text-ash">In person or online. Quoted per engagement.</p>
          </div>
        }
      />

      <section className="py-24 sm:py-32">
        <Container>
          <h2 className="max-w-3xl text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">
            Who we <Accent>work with.</Accent>
          </h2>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {AUDIENCES.map((item, index) => (
              <Reveal key={item.name} delay={index * 0.06}>
                <div className="h-full rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10">
                  <span className="grid size-12 place-items-center rounded-2xl bg-gold/10 text-gold ring-1 ring-gold/20">
                    <item.icon className="size-5" />
                  </span>
                  <h3 className="mt-10 text-xl font-semibold text-bone">{item.name}</h3>
                  <p className="mt-2 text-ash">{item.line}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <Steps
        title={
          <>
            From enquiry to <Accent>impact.</Accent>
          </>
        }
        steps={[
          { name: "Tell us about your people", line: "Send the form below. It takes two minutes." },
          { name: "Get a proposal", line: "We reply within 3 working days with a format and quote." },
          { name: "We deliver", line: "A session designed for your audience and goals." },
          { name: "Momentum continues", line: "Attendees get a clear next step to keep building." },
        ]}
      />

      <section id="enquire" className="scroll-mt-24 py-24 sm:py-32">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <Eyebrow>Enquire</Eyebrow>
            <h2 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">
              Let&apos;s build something <Accent>great.</Accent>
            </h2>
            <p className="mt-6 max-w-md text-lg text-ash">
              Tell us about your organisation and audience. We&apos;ll come back with a
              tailored proposal.
            </p>
          </div>
          <LeadForm
            subject="Workshop enquiry"
            submitLabel="Request a proposal"
            successTitle="Enquiry received."
            successBody="Thanks. We'll reply within 3 working days with a proposal."
            fields={[
              { name: "fullName", label: "Your name", required: true, placeholder: "Ada Obi" },
              { name: "email", label: "Work email", type: "email", required: true, placeholder: "ada@university.edu.ng" },
              { name: "organisation", label: "Organisation", required: true, placeholder: "University of Lagos" },
              {
                name: "type",
                label: "Organisation type",
                type: "select",
                required: true,
                options: ["University", "Student union", "NGO / programme", "Company", "Other"],
              },
              { name: "audienceSize", label: "Expected attendees", type: "number", placeholder: "150" },
              { name: "timing", label: "Preferred date or month", placeholder: "March 2027" },
              {
                name: "goals",
                label: "What would you like attendees to leave with?",
                type: "textarea",
                required: true,
                placeholder: "Our final-year students need help showing employers their value.",
              },
            ]}
          />
        </Container>
      </section>
    </>
  );
}
