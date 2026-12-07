import type { Metadata } from "next";
import { Check } from "lucide-react";
import OfferHero, { IncludesGrid } from "../../../components/brand/OfferHero";
import WeeksTimeline from "../../../components/brand/WeeksTimeline";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import { Reveal } from "../../../components/brand/motion";
import { Accent, ButtonLink, Container } from "../../../components/brand/primitives";
import {
  AUDIT_CREDIT_WINDOW_DAYS,
  BRAND_BUILD_FREE_CIRCLE_MONTHS,
  BRAND_BUILD_INSTALMENT,
  NAIRA,
  getOffer,
} from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Join Brand Build Coaching",
  description:
    "Six weeks of one-on-one coaching. Leave with a clear understanding of the brand you're building, positioning, messaging, content pillars, a 30-day content plan and a 90-day roadmap.",
};

const offer = getOffer("brand_build");

const PLANS = [
  {
    name: "Pay in full",
    price: offer.priceLabel,
    note: "One payment",
    href: "/start?offer=brand_build&plan=full",
    featured: true,
  },
  {
    name: "Two instalments",
    price: `2 × ${NAIRA.format(BRAND_BUILD_INSTALMENT)}`,
    note: "Second payment due before week 4",
    href: "/start?offer=brand_build&plan=instalments",
  },
];

export default function BrandBuildPage() {
  return (
    <>
      <OfferHero
        eyebrow="Brand Build Coaching · The flagship"
        title="Six weeks that lock"
        accent="greatness in."
        intro={offer.summary}
        price={offer.priceLabel}
        priceNote={`or pay in 2 instalments of ${NAIRA.format(BRAND_BUILD_INSTALMENT)} · ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle included`}
        cta={offer.cta}
        secondary={{ label: "Start with an audit", href: "/audit" }}
      />

      <IncludesGrid
        title={
          <>
            Everything you need to be <Accent>undeniable.</Accent>
          </>
        }
        items={[
          { name: "Brand clarity", line: "A clear understanding of, and insight into, the brand you're building." },
          { name: "Positioning", line: "A statement that makes you the obvious choice for the right people." },
          { name: "Messaging framework", line: "The words that make people get it, and want it." },
          { name: "Content pillars", line: "The few themes you'll be known for." },
          { name: "30-day content plan", line: "Exactly what to post, so you start strong." },
          { name: "90-day roadmap", line: "The milestones that turn visibility into value." },
          { name: "Weekly accountability", line: "Check-ins every week so the plan becomes action." },
        ]}
      />

      <WeeksTimeline cta={{ label: "Start Brand Build Coaching", href: offer.cta.href }} />

      <section className="py-14 sm:py-32">
        <Container>
          <h2 className="max-w-3xl text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">
            Choose how you <Accent>pay.</Accent>
          </h2>
          <p className="mt-6 max-w-2xl text-lg text-ash">
            Had your first audit session in the last {AUDIT_CREDIT_WINDOW_DAYS} days? Your ₦25,000
            comes off automatically at checkout. Prefer a bank transfer? Choose &quot;Pay manually&quot;
            at checkout and we&apos;ll sort it out on WhatsApp.
          </p>
          <div className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-2">
            {PLANS.map((plan, index) => (
              <Reveal key={plan.name} delay={index * 0.08}>
                <div
                  className={`flex h-full flex-col rounded-[2rem] p-8 sm:p-10 ring-1 ${
                    plan.featured ? "bg-gradient-to-b from-gold/[0.12] to-ink-900 ring-gold/50" : "bg-ink-900 ring-white/10"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.2em] text-smoke">{plan.name}</p>
                  <p className="mt-6 font-display text-5xl font-semibold text-bone">{plan.price}</p>
                  <p className="mt-2 text-ash">{plan.note}</p>
                  <ul className="mt-8 space-y-3 border-t border-white/10 pt-8 text-sm text-bone/85">
                    {["6 weeks of 1:1 coaching", "Every deliverable in your Brand Vault", `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle`].map((item) => (
                      <li key={item} className="flex gap-3">
                        <Check className="size-4 text-gold" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-10">
                    <ButtonLink href={plan.href} variant={plan.featured ? "gold" : "ghost"} className="w-full">
                      {plan.featured ? `Pay ${offer.priceLabel}` : `Pay ${NAIRA.format(BRAND_BUILD_INSTALMENT)} now`}
                    </ButtonLink>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <Faq
        items={[
          {
            q: "Do I need the audit first?",
            a: "It's not required, but it's the best start. Your ₦25,000 is credited in full if you sign up within 14 days of your first audit session.",
          },
          {
            q: "What's different for founders?",
            a: "Weeks 5 and 6 shift to offer design, pricing and monetisation, so your personal brand sells your business.",
          },
          {
            q: "How much time does it take each week?",
            a: "One live session plus 2–4 hours of focused work between sessions.",
          },
          {
            q: "What happens after six weeks?",
            a: `You join the Growth Circle free for ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months to keep your momentum and your accountability.`,
          },
        ]}
      />

      <FinalCta
        title={
          <>
            Six weeks from now, you&apos;re <Accent gold={false}>undeniable.</Accent>
          </>
        }
        body="Start Brand Build Coaching today, or begin with a ₦25,000 audit that's credited in full."
        ctaLabel="Start Brand Build Coaching"
        ctaHref={offer.cta.href}
      />
    </>
  );
}
