import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Compass, Gauge, HeartPulse, MapPin, MessageCircleHeart, Target, UserRound } from "lucide-react";
import AppWaitlist from "../../../components/brand/app/AppWaitlist";
import PhoneFrame from "../../../components/brand/app/PhoneFrame";
import StoreBadges from "../../../components/brand/app/StoreBadges";
import { Reveal } from "../../../components/brand/motion";
import { Accent, ButtonLink, Container, Eyebrow, SectionHeader } from "../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "Brand Doctor: a free checkup for your personal brand",
  description:
    "Brand Doctor is a two-minute checkup on your personal brand inside the Ourtalento app. Answer six honest questions, then book a free call to go through them with the team.",
  alternates: { canonical: "/brand-doctor" },
};

const CHECKS = [
  { icon: Gauge, title: "How clear you are", body: "Do people know what you want to be known for? You rate it from 1 to 5." },
  { icon: MapPin, title: "Where you show up", body: "LinkedIn, Instagram, X, TikTok, YouTube, your own site, or nowhere yet." },
  { icon: CalendarCheck, title: "How often you post", body: "Every day, once a week, rarely. Rhythm matters more than volume." },
  { icon: HeartPulse, title: "What's holding you back", body: "Not knowing what to say, no time, fear of being seen, or posting with no results." },
  { icon: Target, title: "Where you want to go", body: "A job, clients, an audience, credibility. Your brand should work toward one of them." },
  { icon: Compass, title: "Anything else", body: "Room to tell us what the questions missed, in your own words." },
];

const STEPS = [
  {
    n: "01",
    title: "Open it from Home",
    body: "Brand Doctor sits right on your Home screen in the app, below Talk to a mentor.",
    src: "/app-screens/brand-doctor-home.webp",
    alt: "The Ourtalento app Home screen with the Brand Doctor card",
  },
  {
    n: "02",
    title: "Answer six honest questions",
    body: "Tap through a short checkup. No essays, no right answers. It takes about two minutes.",
    src: "/app-screens/brand-doctor-where.webp",
    alt: "A Brand Doctor question: where do people find you online today?",
  },
  {
    n: "03",
    title: "Book your free call",
    body: "Your answers go straight to the team. Pick a time and we'll talk them through with you.",
    src: "/app-screens/brand-doctor-sent.webp",
    alt: "Checkup sent, with a button to book a free 30-minute call",
  },
];

const GETS = [
  { icon: Gauge, title: "An honest picture", body: "Six questions that show where your brand is strong and where it leaks." },
  { icon: UserRound, title: "A real person reads it", body: "Every checkup goes to the Ourtalento team, not a robot." },
  { icon: MessageCircleHeart, title: "A free 30-minute call", body: "Talk through your answers and leave with your next steps. One free call every 30 days." },
];

export default function BrandDoctorPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden pb-16 pt-32 sm:pt-44">
        <div aria-hidden className="brand-grid-bg absolute inset-0" />
        <div aria-hidden className="absolute -top-40 right-0 h-[34rem] w-[44rem] rounded-full bg-gold/15 blur-[140px]" />
        <Container className="relative grid items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <Eyebrow>Brand Doctor · in the Ourtalento app</Eyebrow>
            <h1 className="mt-6 text-[clamp(2.75rem,6.5vw,5.5rem)] font-semibold leading-[0.95] text-bone">
              How healthy is your <Accent>brand?</Accent>
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-ash sm:text-xl">
              A two-minute checkup on your personal brand. Answer six honest questions in the app, then book a free
              call and we&apos;ll go through it with you.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <ButtonLink href="#get-the-app" size="lg">
                Get the app
              </ButtonLink>
              <Link href="/app" className="text-sm text-ash underline-offset-4 hover:text-gold hover:underline">
                See everything the app does
              </Link>
            </div>
            <StoreBadges className="mt-8" />
          </Reveal>

          <Reveal delay={0.15} className="relative mx-auto w-full max-w-[26rem]">
            <div className="relative h-[34rem] sm:h-[38rem]">
              <PhoneFrame
                src="/app-screens/brand-doctor-scale.webp"
                alt="A Brand Doctor question with a 1 to 5 scale"
                className="absolute left-0 top-10 w-[60%] -rotate-6 opacity-90"
                sizes="(min-width: 1024px) 250px, 55vw"
              />
              <PhoneFrame
                src="/app-screens/brand-doctor-intro.webp"
                alt="Brand Doctor in the Ourtalento app: How healthy is your brand?"
                className="absolute right-0 top-0 w-[64%] rotate-3"
                priority
                sizes="(min-width: 1024px) 270px, 60vw"
              />
            </div>
          </Reveal>
        </Container>
      </section>

      {/* What it checks */}
      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeader
              eyebrow="What the checkup looks at"
              title={
                <>
                  Six questions. <Accent>One clear picture.</Accent>
                </>
              }
              intro="The same questions a brand coach would ask in your first meeting, ready whenever you are."
            />
          </Reveal>
          <div className="mt-14 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {CHECKS.map((check, i) => (
              <div key={check.title} className="bg-ink-900 p-8">
                <Reveal delay={i * 0.05}>
                  <span className="grid size-11 place-items-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/20">
                    <check.icon className="size-5" />
                  </span>
                  <h3 className="mt-6 text-xl font-semibold text-bone">{check.title}</h3>
                  <p className="mt-2 text-ash">{check.body}</p>
                </Reveal>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* How it works */}
      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeader
              eyebrow="How it works"
              align="center"
              title={
                <>
                  From checkup to call in <Accent>three steps.</Accent>
                </>
              }
            />
          </Reveal>
          <ol className="mt-16 grid gap-16 md:grid-cols-3 md:gap-10">
            {STEPS.map((step, i) => (
              <li key={step.n}>
                <Reveal delay={i * 0.1} className="flex flex-col items-center text-center">
                  <PhoneFrame src={step.src} alt={step.alt} className="w-full max-w-[16.5rem]" sizes="(min-width: 768px) 264px, 70vw" />
                  <p className="mt-10 font-serif-accent text-4xl italic text-gold/70">{step.n}</p>
                  <h3 className="mt-3 text-2xl font-semibold text-bone">{step.title}</h3>
                  <p className="mt-2 max-w-xs text-ash">{step.body}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* What you get */}
      <section className="py-20 sm:py-28">
        <Container className="grid items-center gap-14 lg:grid-cols-[1fr_1.2fr]">
          <Reveal className="mx-auto w-full max-w-[18rem]">
            <PhoneFrame src="/app-screens/brand-doctor-blocker.webp" alt="A Brand Doctor question: what's holding your brand back most?" />
          </Reveal>
          <div>
            <Reveal>
              <SectionHeader
                eyebrow="What you get"
                title={
                  <>
                    A diagnosis, then <Accent>a plan.</Accent>
                  </>
                }
                intro="Most people never find out why their brand isn't working. Brand Doctor tells you, and then a coach helps you fix it."
              />
            </Reveal>
            <ul className="mt-10 space-y-6">
              {GETS.map((get, i) => (
                <li key={get.title}>
                  <Reveal delay={i * 0.08} className="flex gap-5">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold text-on-gold">
                      <get.icon className="size-5" />
                    </span>
                    <span>
                      <span className="block text-lg font-semibold text-bone">{get.title}</span>
                      <span className="mt-1 block text-ash">{get.body}</span>
                    </span>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <AppWaitlist source="Brand Doctor page" />
    </>
  );
}
