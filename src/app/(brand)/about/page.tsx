import type { Metadata } from "next";
import Founder from "../../../components/brand/home/Founder";
import Method from "../../../components/brand/home/Method";
import Pillars from "../../../components/brand/home/Pillars";
import Ecosystem from "../../../components/brand/home/Ecosystem";
import FinalCta from "../../../components/brand/FinalCta";
import { Reveal } from "../../../components/brand/motion";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "About",
  description:
    "Ourtalento is a personal brand consulting firm built on the T.R.U.E. Method™. We make it impossible for talented people not to be great.",
};

const BELIEFS = [
  { title: "Greatness is a system", body: "Not luck, not hype. Identity, visibility, value and accountability, built deliberately." },
  { title: "Talent deserves a stage", body: "The world is full of gifted people nobody has heard of. We change who gets heard." },
  { title: "Consistency beats intensity", body: "A thousand ordinary days of showing up build an extraordinary name." },
];

export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden pb-20 pt-40 sm:pt-48">
        <div aria-hidden className="brand-grid-bg absolute inset-0" />
        <div aria-hidden className="absolute -top-48 left-1/3 h-[36rem] w-[50rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
        <Container className="relative">
          <Reveal>
            <Eyebrow>About Ourtalento</Eyebrow>
            <h1 className="mt-6 max-w-5xl text-[clamp(3rem,7vw,6rem)] font-semibold leading-[0.95] text-bone">
              We make it impossible for you <Accent>not to be great.</Accent>
            </h1>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-ash sm:text-xl">
              Ourtalento is a personal brand consulting firm for professionals, emerging
              talent and founders. We turn what you&apos;re good at into a name people
              know, trust and pay for.
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="pb-12">
        <Container>
          <div className="grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 md:grid-cols-3">
            {BELIEFS.map((belief, index) => (
              <div key={belief.title} className="bg-ink-900 p-8 sm:p-10">
                <Reveal delay={index * 0.08}>
                  <p className="font-serif-accent text-5xl italic text-gold/70">0{index + 1}</p>
                  <h2 className="mt-8 text-2xl font-semibold text-bone">{belief.title}</h2>
                  <p className="mt-3 text-ash">{belief.body}</p>
                </Reveal>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <Founder />
      <Pillars />
      <Method />
      <Ecosystem />
      <FinalCta />
    </>
  );
}
