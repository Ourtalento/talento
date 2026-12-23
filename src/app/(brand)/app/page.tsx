import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Coins, ListChecks, Stethoscope, Users, Video } from "lucide-react";
import AppWaitlist from "../../../components/brand/app/AppWaitlist";
import PhoneFrame from "../../../components/brand/app/PhoneFrame";
import StoreBadges from "../../../components/brand/app/StoreBadges";
import { Reveal } from "../../../components/brand/motion";
import { Accent, ButtonLink, Container, Eyebrow, SectionHeader } from "../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "The Ourtalento app: show up for your goals every day",
  description:
    "Daily tasks for your goals, a Growth Score that shows your progress, a community that cheers you on, mentor calls and the Brand Doctor. Coming soon to the App Store and Google Play.",
  alternates: { canonical: "/app" },
};

const FEATURES = [
  {
    icon: ListChecks,
    title: "Goals broken into daily tasks",
    body: "Set a goal for the next few months. You and your coach break it into small tasks, so every day you know exactly what to do.",
  },
  {
    icon: BarChart3,
    title: "A Growth Score you can trust",
    body: "Built only from what you actually did: tasks finished in the last 28 days and your streak. Watch it climb week by week.",
  },
  {
    icon: Users,
    title: "A community that shows up too",
    body: "Post your one thing for the week, cheer other members on, and chat in your home community.",
  },
  {
    icon: Video,
    title: "Calls with mentors",
    body: "Browse mentors by skill and book a video call in a few taps. Growth Circle members get call credits every month.",
  },
  {
    icon: Stethoscope,
    title: "Brand Doctor",
    body: "A two-minute checkup on your personal brand, followed by a free call with the team.",
    href: "/brand-doctor",
  },
  {
    icon: Coins,
    title: "Points for showing up",
    body: "Earn points for finished days, streaks and check-ins, then spend them on Library items and merch.",
  },
];

const SHOWCASE = [
  { src: "/app-screens/home.webp", alt: "Home: your Growth Score, streak tracker and today's tasks", label: "Home" },
  { src: "/app-screens/goals.webp", alt: "Goals: this week's progress and objectives", label: "Goals" },
  { src: "/app-screens/growth.webp", alt: "Growth dashboard: score breakdown, streaks and goal progress", label: "Growth" },
  { src: "/app-screens/points.webp", alt: "Growth points: balance and how to earn more", label: "Points" },
];

export default function AppPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden pb-16 pt-32 sm:pt-44">
        <div aria-hidden className="brand-grid-bg absolute inset-0" />
        <div aria-hidden className="absolute -top-48 left-1/3 h-[36rem] w-[50rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
        <Container className="relative grid items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <Eyebrow>The Ourtalento app</Eyebrow>
            <h1 className="mt-6 text-[clamp(2.75rem,6.5vw,5.5rem)] font-semibold leading-[0.95] text-bone">
              Show up for your goals, <Accent>every day.</Accent>
            </h1>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-ash sm:text-xl">
              Big goals become small daily tasks. Your coach, your community and your Growth Score keep you going
              until it&apos;s done.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <ButtonLink href="#get-the-app" size="lg">
                Get the app
              </ButtonLink>
              <Link href="/brand-doctor" className="text-sm text-ash underline-offset-4 hover:text-gold hover:underline">
                Try the Brand Doctor
              </Link>
            </div>
            <StoreBadges className="mt-8" />
          </Reveal>

          <Reveal delay={0.15} className="relative mx-auto w-full max-w-[26rem]">
            <div className="relative h-[34rem] sm:h-[38rem]">
              <PhoneFrame
                src="/app-screens/growth.webp"
                alt="Growth dashboard in the Ourtalento app"
                className="absolute left-0 top-10 w-[60%] -rotate-6 opacity-90"
                sizes="(min-width: 1024px) 250px, 55vw"
              />
              <PhoneFrame
                src="/app-screens/home.webp"
                alt="Home screen of the Ourtalento app"
                className="absolute right-0 top-0 w-[64%] rotate-3"
                priority
                sizes="(min-width: 1024px) 270px, 60vw"
              />
            </div>
          </Reveal>
        </Container>
      </section>

      {/* Features */}
      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeader
              eyebrow="What's inside"
              title={
                <>
                  Everything you need to <Accent>keep going.</Accent>
                </>
              }
              intro="Ourtalento is a personal brand consulting and coaching firm. The app is where the work happens between sessions."
            />
          </Reveal>
          <div className="mt-14 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, i) => (
              <div key={feature.title} className="bg-ink-900 p-8">
                <Reveal delay={i * 0.05}>
                  <span className="grid size-11 place-items-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/20">
                    <feature.icon className="size-5" />
                  </span>
                  <h3 className="mt-6 text-xl font-semibold text-bone">{feature.title}</h3>
                  <p className="mt-2 text-ash">{feature.body}</p>
                  {feature.href ? (
                    <Link href={feature.href} className="mt-4 inline-flex items-center gap-1 text-sm text-gold hover:underline">
                      Learn more <ArrowUpRight className="size-4" />
                    </Link>
                  ) : null}
                </Reveal>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Screens */}
      <section className="py-20 sm:py-28">
        <Container>
          <Reveal>
            <SectionHeader
              eyebrow="A look inside"
              align="center"
              title={
                <>
                  Simple screens. <Accent>Real progress.</Accent>
                </>
              }
            />
          </Reveal>
          <div className="mt-16 grid grid-cols-2 gap-8 lg:grid-cols-4">
            {SHOWCASE.map((screen, i) => (
              <Reveal key={screen.src} delay={i * 0.08} className="flex flex-col items-center">
                <PhoneFrame src={screen.src} alt={screen.alt} className="w-full max-w-[15rem]" sizes="(min-width: 1024px) 240px, 45vw" />
                <p className="mt-6 text-sm uppercase tracking-[0.2em] text-smoke">{screen.label}</p>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <AppWaitlist source="App page" />

      <section className="pb-24">
        <Container>
          <p className="text-center text-sm text-smoke">
            Read our{" "}
            <Link href="/privacy" className="text-ash underline-offset-4 hover:text-gold hover:underline">
              Privacy Policy
            </Link>
            ,{" "}
            <Link href="/data-protection" className="text-ash underline-offset-4 hover:text-gold hover:underline">
              Data Protection
            </Link>
            ,{" "}
            <Link href="/terms" className="text-ash underline-offset-4 hover:text-gold hover:underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/community-guidelines" className="text-ash underline-offset-4 hover:text-gold hover:underline">
              Community Guidelines
            </Link>
            .
          </p>
        </Container>
      </section>
    </>
  );
}
