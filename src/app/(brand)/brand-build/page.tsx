import type { Metadata } from "next";
import { Check } from "lucide-react";
import OfferHero, { IncludesGrid } from "../../../components/brand/OfferHero";
import MonthsTimeline from "../../../components/brand/MonthsTimeline";
import Faq from "../../../components/brand/Faq";
import FinalCta from "../../../components/brand/FinalCta";
import DollarPrice from "../../../components/brand/DollarPrice";
import { Reveal, SpotlightCard } from "../../../components/brand/motion";
import { Accent, ButtonLink, Container, SectionHeader } from "../../../components/brand/primitives";
import {
  AUDIT_CREDIT_WINDOW_DAYS,
  BRAND_BUILD_DELIVERABLES,
  BRAND_BUILD_FREE_CIRCLE_MONTHS,
  BRAND_BUILD_INSTALMENT,
  BRAND_BUILD_INSTALMENT_USD,
  BRAND_BUILD_INSTALMENTS,
  DOLLAR,
  NAIRA,
  getOffer,
} from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Join Brand Build",
  description:
    "Brand Build is a three-month, hands-on personal brand development programme: research, positioning, strategy, content, three months of social media management and guided execution, done for you and with you. ₦463,000 or ₦155,000 monthly.",
};

const offer = getOffer("brand_build");

const APPROACHES = [
  {
    name: "Done-For-You",
    short: "DFY",
    line: "We take responsibility for key aspects of your brand development, including research, auditing, positioning, strategy and agreed content deliverables.",
  },
  {
    name: "Done-With-You",
    short: "DWY",
    line: "You work alongside our team through coaching, collaboration, feedback and guided implementation.",
  },
];

const PLANS = [
  {
    name: "Pay in full",
    price: offer.priceLabel,
    usdPrice: offer.usdPriceLabel,
    note: "One payment",
    href: "/start?offer=brand_build&plan=full",
    button: "Pay in full",
    featured: true,
  },
  {
    name: "Pay monthly",
    price: `${NAIRA.format(BRAND_BUILD_INSTALMENT)}/month`,
    usdPrice: `${DOLLAR.format(BRAND_BUILD_INSTALMENT_USD)}/month`,
    note: `${BRAND_BUILD_INSTALMENTS} monthly payments`,
    href: "/start?offer=brand_build&plan=instalments",
    button: "Pay monthly",
  },
];

export default function BrandBuildPage() {
  return (
    <>
      <OfferHero
        eyebrow="Brand Build · Our flagship programme"
        title="Your brand deserves more than a strategy. It deserves"
        accent="execution."
        longTitle
        intro="A three-month, hands-on personal brand development experience where we work with you to build, position and grow your brand."
        price={offer.priceLabel}
        priceNote={`or ${NAIRA.format(BRAND_BUILD_INSTALMENT)} monthly · ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle included`}
        usdPrice={offer.usdPriceLabel}
        usdPriceNote={offer.usdPriceNote}
        cta={offer.cta}
        secondary={{ label: "Start with an audit", href: "/audit" }}
      />

      <IncludesGrid
        title={
          <>
            Everything you need to build an <Accent>undeniable brand.</Accent>
          </>
        }
        items={[...BRAND_BUILD_DELIVERABLES]}
      />

      <MonthsTimeline cta={{ label: "Start Brand Build", href: offer.cta.href }} />

      <section className="relative overflow-hidden border-y border-white/10 bg-ink-900 py-16 sm:py-32">
        <div aria-hidden className="absolute -right-40 top-1/4 h-96 w-96 rounded-full bg-gold/10 blur-[120px]" />
        <Container className="relative">
          <SectionHeader
            eyebrow="Our delivery approach"
            title={
              <>
                We don&apos;t just tell you what to do. <Accent>We build with you.</Accent>
              </>
            }
            intro="Brand Build combines two approaches."
          />
          <div className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-2">
            {APPROACHES.map((approach, index) => (
              <Reveal key={approach.short} delay={index * 0.08} className="h-full">
                <SpotlightCard className="h-full rounded-[2rem] bg-ink-950 p-8 ring-1 ring-white/10 sm:p-10">
                  <span className="font-serif-accent text-5xl italic text-gold/70">{approach.short}</span>
                  <h3 className="mt-6 text-2xl font-semibold text-bone">{approach.name}</h3>
                  <p className="mt-3 leading-relaxed text-ash">{approach.line}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <div className="mt-10 flex flex-col gap-6 border-t border-white/10 pt-10 sm:mt-14 lg:flex-row lg:items-center lg:justify-between">
              <p className="max-w-2xl text-xl leading-relaxed text-bone sm:text-2xl">
                The goal is simple: you don&apos;t just leave with a document. You leave with a brand
                you&apos;ve <Accent>actively started building.</Accent>
              </p>
              <ButtonLink href={offer.cta.href} size="lg">
                {offer.cta.label}
              </ButtonLink>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="py-14 sm:py-32">
        <Container>
          <h2 className="max-w-3xl text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">
            Choose how you <Accent>pay.</Accent>
          </h2>
          <p className="mt-6 max-w-2xl text-lg text-ash">
            Had your audit session in the last {AUDIT_CREDIT_WINDOW_DAYS} days? Your audit fee comes off
            automatically at checkout. Prefer a bank transfer? Choose &quot;Pay manually&quot; at checkout
            and we&apos;ll sort it out on WhatsApp.
          </p>
          <div className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-2">
            {PLANS.map((plan, index) => (
              <Reveal key={plan.name} delay={index * 0.08}>
                <div
                  className={`flex h-full flex-col rounded-[2rem] p-8 ring-1 sm:p-10 ${
                    plan.featured ? "bg-gradient-to-b from-gold/[0.12] to-ink-900 ring-gold/50" : "bg-ink-900 ring-white/10"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.2em] text-smoke">{plan.name}</p>
                  <p className="mt-6 font-display text-5xl font-semibold text-bone">{plan.price}</p>
                  <DollarPrice className="mt-2 block font-display text-2xl font-semibold text-gold">{plan.usdPrice}</DollarPrice>
                  <p className="mt-2 text-ash">{plan.note}</p>
                  <ul className="mt-8 space-y-3 border-t border-white/10 pt-8 text-sm text-bone/85">
                    {[
                      "Three months of hands-on brand development",
                      "Every deliverable in your Brand Vault",
                      `${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle`,
                    ].map((item) => (
                      <li key={item} className="flex gap-3">
                        <Check className="size-4 text-gold" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-10">
                    <ButtonLink href={plan.href} variant={plan.featured ? "gold" : "ghost"} className="w-full">
                      {plan.button}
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
            q: "Do I need to complete a Brand Audit first?",
            a: `No. However, we recommend starting with a Brand Audit. If you sign up for Brand Build within ${AUDIT_CREDIT_WINDOW_DAYS} days of your first audit session, your audit fee is credited in full towards your Brand Build investment.`,
          },
          {
            q: "Who is Brand Build for?",
            a: "Brand Build is designed for entrepreneurs, founders, professionals, creatives and individuals who want to establish a strong personal brand and create more opportunities through their expertise.",
          },
          {
            q: "Is this a coaching programme or a done-for-you service?",
            a: "It's both. We combine Done-For-You brand development with Done-With-You coaching and implementation. Our team handles key aspects of the development process while working closely with you throughout.",
          },
          {
            q: "How long does the programme last?",
            a: "Three months. The first month focuses on discovery and foundation, the second on strategy and development, and the third on execution and growth.",
          },
          {
            q: "Will you create my content?",
            a: "We support content development, including ideas, scripts, messaging and creative direction. Specific production and publishing deliverables will be agreed during onboarding.",
          },
          {
            q: "What happens after three months?",
            a: "You can continue developing your brand independently or remain part of the Growth Circle for ongoing coaching, accountability, training and opportunities.",
          },
        ]}
      />

      <FinalCta
        title={
          <>
            Your brand deserves more than a plan. <Accent gold={false}>It deserves execution.</Accent>
          </>
        }
        body={`You already have something valuable to offer. Let's build a brand that communicates it, positions you for opportunities and makes your value impossible to overlook. Start your Brand Build today: ${offer.priceLabel} · Three months.`}
        ctaLabel="Let's Build Your Brand"
        ctaHref={offer.cta.href}
      />
    </>
  );
}
