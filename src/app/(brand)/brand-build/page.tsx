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
  BRAND_BUILD_DELIVERABLES,
  BRAND_BUILD_FREE_CIRCLE_MONTHS,
  BRAND_BUILD_INSTALMENT,
  BRAND_BUILD_INSTALMENT_USD,
  BRAND_BUILD_INSTALMENTS,
  DOLLAR,
  NAIRA,
  SPRINT_GRADUATE_DISCOUNT_LABEL,
  getOffer,
} from "../../../lib/offers";

export const metadata: Metadata = {
  title: "Join Brand Build",
  description:
    "Six weeks to a brand that works for you. One-on-one brand development for founders, creatives and business owners, done for you and with you. ₦173,000, or two instalments of ₦90,000, with three months of Growth Circle free.",
};

const offer = getOffer("brand_build");

const APPROACHES = [
  {
    name: "Done-For-You",
    short: "DFY",
    line: "We take responsibility for key aspects of your brand development, including research, diagnosis, positioning, strategy and agreed content deliverables.",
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
    name: "Pay in two",
    price: `${BRAND_BUILD_INSTALMENTS} × ${NAIRA.format(BRAND_BUILD_INSTALMENT)}`,
    usdPrice: `${BRAND_BUILD_INSTALMENTS} × ${DOLLAR.format(BRAND_BUILD_INSTALMENT_USD)}`,
    note: `${NAIRA.format(BRAND_BUILD_INSTALMENT * BRAND_BUILD_INSTALMENTS)} in total. The second before week 4.`,
    href: "/start?offer=brand_build&plan=instalments",
    button: "Pay in two",
  },
];

export default function BrandBuildPage() {
  return (
    <>
      <OfferHero
        eyebrow="Brand Build · Our flagship programme"
        title="Six weeks to a brand that"
        accent="works for you."
        longTitle
        intro="A personalised, one-on-one brand development experience combining Done-For-You and Done-With-You brand development. Designed for founders, creatives and business owners who want dedicated strategic support to establish, develop and implement a strong personal or business brand."
        price={offer.priceLabel}
        priceNote={`or two instalments of ${NAIRA.format(BRAND_BUILD_INSTALMENT)} · ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months of Growth Circle included`}
        usdPrice={offer.usdPriceLabel}
        usdPriceNote={offer.usdPriceNote}
        cta={offer.cta}
        secondary={{ label: "Start with Brand Sprint", href: "/brand-sprint" }}
      />

      <IncludesGrid
        title={
          <>
            What you&apos;ll <Accent>get.</Accent>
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
            Finished a Brand Sprint? You get {SPRINT_GRADUATE_DISCOUNT_LABEL} off, automatically at checkout.
            Prefer a bank transfer? Choose &quot;Pay manually&quot; at checkout and we&apos;ll sort it out on
            WhatsApp.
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
                      "Six weeks of one-on-one brand development",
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
            q: "Do I need to do a Brand Sprint first?",
            a: `No. You can start with Brand Build. If you've done a Brand Sprint, you get ${SPRINT_GRADUATE_DISCOUNT_LABEL} off Brand Build. Not sure where to start? Take the free Brand Doctor.`,
          },
          {
            q: "Who is Brand Build for?",
            a: "Brand Build is for startup founders, small business owners, product sellers and creatives who are ready for personalised, one-on-one support to develop and position their brands. It's particularly suited to people who want dedicated guidance, strategic direction and hands-on support with implementing their brand.",
          },
          {
            q: "Is this a coaching programme or a done-for-you service?",
            a: "It's both. We combine Done-For-You brand development with Done-With-You coaching and implementation. Our team handles key aspects of the development process while working closely with you throughout.",
          },
          {
            q: "How long does the programme last?",
            a: "Six weeks. Weeks 1 and 2 focus on discovery and foundation, weeks 3 and 4 on strategy and development, and weeks 5 and 6 on execution and growth.",
          },
          {
            q: "Can I pay for Brand Build in installments?",
            a: "Yes. You can pay ₦173,000 in full or split your payment into two installments of ₦90,000, totalling ₦180,000. The second installment is due before week 4.",
          },
          {
            q: "Will you create my content?",
            a: "We support content development, including ideas, scripts, messaging and creative direction. Specific production and publishing deliverables will be agreed during onboarding.",
          },
          {
            q: "What happens after six weeks?",
            a: `You keep growing in the Growth Circle: your first ${BRAND_BUILD_FREE_CIRCLE_MONTHS} months are included at no additional cost, with continued guidance, accountability and community.`,
          },
        ]}
      />

      <FinalCta
        title={
          <>
            Your brand deserves more than a plan. <Accent gold={false}>It deserves execution.</Accent>
          </>
        }
        body={`You already have something valuable to offer. Let's build a brand that communicates it, positions you for opportunities and makes your value impossible to overlook. Start your Brand Build today: ${offer.priceLabel} · Six weeks.`}
        ctaLabel="Apply for Brand Build"
        ctaHref={offer.cta.href}
      />
    </>
  );
}
