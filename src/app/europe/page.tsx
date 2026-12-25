import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Check, Radio, Users, Video } from "lucide-react";
import Founder from "../../components/brand/home/Founder";
import { SPAIN_COMMUNITY_URL } from "../../components/brand/home/Ecosystem";
import { Reveal } from "../../components/brand/motion";
import { Accent, ButtonLink, Container, Eyebrow, SectionHeader } from "../../components/brand/primitives";
import { PLANS, formatEuro } from "../../lib/programs";
import BrandLogo from "../../components/brand/BrandLogo";
import { isVolunteerCallOpen } from "../../lib/spain/volunteers";

export const metadata: Metadata = {
  title: { absolute: "Ourtalento Europe | Impossible not to be great" },
  description:
    "The Ourtalento community for students and young professionals in Spain and across Europe: lessons, live classes and people who are building too.",
};

const PLAN_CARDS = [
  {
    code: "monthly",
    name: "Monthly",
    price: formatEuro(PLANS.EUR.monthly.initialAmount),
    period: "per month",
  },
  {
    code: "yearly",
    name: "Yearly",
    price: formatEuro(PLANS.EUR.yearly.initialAmount),
    period: "per year",
    featured: true,
  },
] as const;

const BENEFITS = [
  { icon: BookOpen, name: "Self-paced lessons", line: "Week-by-week lessons on personal branding, career and visibility." },
  { icon: Radio, name: "Live classes", line: "Join live sessions with Precious and the Ourtalento team." },
  { icon: Users, name: "The paid community", line: "A WhatsApp community of members building in Europe, with accountability." },
  { icon: Video, name: "Replays and resources", line: "Catch up any time from your dashboard." },
];

/**
 * Visitors from Europe see this page instead of the Nigerian consulting site:
 * the community plans they've always had, in euros.
 */
export default function EuropePage() {
  return (
    <div className="brand-grain relative isolate min-h-screen overflow-x-clip bg-ink-950 text-bone">
      <header className="relative z-20">
        <Container className="flex items-center justify-between py-6">
          <Link href="/europe" aria-label="Ourtalento Europe">
            <BrandLogo className="h-8" />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-full px-4 py-2 text-sm text-ash hover:text-bone">
              Log in
            </Link>
            <ButtonLink href="/register">
              Join
            </ButtonLink>
          </div>
        </Container>
      </header>

      <main>
        <section className="relative overflow-hidden pb-16 pt-16 sm:pb-24 sm:pt-28">
          <div aria-hidden className="brand-grid-bg absolute inset-0" />
          <div aria-hidden className="absolute -top-40 left-1/2 h-[42rem] w-[60rem] -translate-x-1/2 rounded-full bg-gold/20 blur-[140px]" />
          <Container className="relative flex flex-col items-center text-center">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-xs text-ash ring-1 ring-white/10">
              <span className="size-1.5 rounded-full bg-gold shadow-[0_0_12px_#f5b83d]" />
              Ourtalento · Spain &amp; Europe
            </p>
            <h1 className="mt-8 max-w-5xl text-[clamp(2.75rem,8vw,6.75rem)] font-semibold leading-[0.95] text-bone">
              It is impossible for you not to be <Accent>great.</Accent>
            </h1>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ash sm:text-xl">
              The Ourtalento community for students and young professionals in Spain and across
              Europe. Learn, show up and grow with people who are building too.
            </p>
            <div className="mt-10 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <ButtonLink href="#plans" size="lg">
                Join the community
              </ButtonLink>
              <ButtonLink href={SPAIN_COMMUNITY_URL} variant="ghost" size="lg">
                Join the free Spain Community
              </ButtonLink>
            </div>
          </Container>
        </section>

        <section className="py-16 sm:py-28">
          <Container>
            <SectionHeader
              eyebrow="What you get"
              title={
                <>
                  Everything you need to <Accent>keep growing.</Accent>
                </>
              }
            />
            <div className="mt-10 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 sm:mt-16 sm:grid-cols-2">
              {BENEFITS.map((benefit, index) => (
                <Reveal key={benefit.name} delay={index * 0.06} className="h-full">
                  <div className="h-full bg-ink-900 p-8">
                    <benefit.icon className="size-6 text-gold" />
                    <h3 className="mt-6 text-2xl font-semibold text-bone">{benefit.name}</h3>
                    <p className="mt-2 text-ash">{benefit.line}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </Container>
        </section>

        <section id="plans" className="scroll-mt-10 py-16 sm:py-28">
          <Container>
            <SectionHeader
              eyebrow="Membership"
              title={
                <>
                  Choose your <Accent>plan.</Accent>
                </>
              }
              intro="Prices are in euros. You'll see your local price when you sign up."
            />
            <div className="mt-10 grid gap-4 sm:mt-16 md:grid-cols-2">
              {PLAN_CARDS.map((plan) => (
                <div
                  key={plan.code}
                  className={`card-lift flex flex-col rounded-[2rem] p-8 ring-1 sm:p-10 ${
                    "featured" in plan ? "bg-gradient-to-b from-gold/[0.12] to-ink-900 ring-gold/50" : "bg-ink-900 ring-white/10"
                  }`}
                >
                  <p className="text-xs uppercase tracking-[0.2em] text-smoke">{plan.name}</p>
                  <p className="mt-6 font-display text-5xl font-semibold text-bone">{plan.price}</p>
                  <p className="mt-2 text-ash">{plan.period}</p>
                  <ul className="mt-8 space-y-3 border-t border-white/10 pt-8 text-sm text-bone/85">
                    {BENEFITS.map((benefit) => (
                      <li key={benefit.name} className="flex gap-3">
                        <Check className="size-4 shrink-0 text-gold" />
                        {benefit.name}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-10">
                    <ButtonLink
                      href={`/register?program=${plan.code}`}
                      variant={"featured" in plan ? "gold" : "ghost"}
                      className="w-full"
                    >
                      Join {plan.name.toLowerCase()}
                    </ButtonLink>
                  </div>
                </div>
              ))}
            </div>

            {isVolunteerCallOpen() ? (
            <Link
              href="/europe/volunteer"
              className="group mt-4 flex items-center gap-4 rounded-[2rem] bg-gradient-to-r from-gold/[0.12] to-ink-900 p-6 ring-1 ring-gold/40 transition hover:ring-gold/70 sm:p-8"
            >
              <span className="flex-1">
                <Eyebrow>Ourtalento Spain</Eyebrow>
                <span className="mt-2 block font-display text-xl text-bone">We’re recruiting volunteers</span>
                <span className="block text-sm text-ash">Living in Spain and speak English? Help us run the community. Apply by 29 December.</span>
              </span>
              <ArrowUpRight className="size-5 text-smoke transition-colors group-hover:text-gold" />
            </Link>
            ) : null}

            <a
              href={SPAIN_COMMUNITY_URL}
              target="_blank"
              rel="noreferrer"
              className="group mt-4 flex items-center gap-4 rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 transition hover:ring-gold/40 sm:p-8"
            >
              <img src="/images/community/EUROPE.png" alt="" className="size-12 rounded-xl object-cover ring-1 ring-white/10" />
              <span className="flex-1">
                <Eyebrow>Free</Eyebrow>
                <span className="mt-2 block font-display text-xl text-bone">Spain Community</span>
                <span className="block text-sm text-ash">Not ready to join? Start in our free community on WhatsApp.</span>
              </span>
              <ArrowUpRight className="size-5 text-smoke transition-colors group-hover:text-gold" />
            </a>
          </Container>
        </section>

        <Founder />
      </main>

      <footer className="border-t border-white/10 py-10">
        <Container className="flex flex-col gap-4 text-sm text-ash sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Ourtalento</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/login" className="hover:text-gold">Log in</Link>
            <Link href="/contact" className="hover:text-gold">Contact</Link>
            <Link href="/?region=ng" className="hover:text-gold">Visiting from Nigeria? Main site</Link>
          </div>
        </Container>
      </footer>
    </div>
  );
}
