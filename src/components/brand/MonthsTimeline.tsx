"use client";

import { motion, useScroll, useSpring } from "framer-motion";
import { useRef } from "react";
import { BRAND_BUILD_PHASES, BRAND_BUILD_WEEKS, phaseLabel } from "../../lib/offers";
import { Accent, ButtonLink, Container, SectionHeader } from "./primitives";
import { Reveal } from "./motion";

export default function MonthsTimeline({
  cta = { label: "See Brand Build", href: "/brand-build" },
}: {
  cta?: { label: string; href: string };
}) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <section className="pb-16 pt-10 sm:py-36">
      <Container className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <SectionHeader
            eyebrow="Your six-week experience"
            title={
              <>
                Six weeks to a brand that <Accent>works for you.</Accent>
              </>
            }
            intro="A personalised experience combining Done-For-You and Done-With-You brand development."
          />
        </div>

        <ol ref={ref} className="relative space-y-4 pl-10">
          <span aria-hidden className="absolute bottom-2 left-[0.6875rem] top-2 w-px bg-white/10" />
          <motion.span
            aria-hidden
            style={{ scaleY }}
            className="absolute bottom-2 left-[0.6875rem] top-2 w-px origin-top bg-gradient-to-b from-gold-bright via-gold to-gold-deep"
          />
          {BRAND_BUILD_PHASES.map((phase, index) => (
            <li key={phase.phase} className="relative">
              <span
                aria-hidden
                className="absolute -left-10 top-7 grid size-6 place-items-center rounded-full bg-ink-950 ring-1 ring-gold/60"
              >
                <span className="size-2 rounded-full bg-gold" />
              </span>
              <Reveal delay={index * 0.04}>
                <div className="rounded-3xl bg-ink-900 p-7 ring-1 ring-white/10 transition-colors hover:ring-gold/30 sm:p-8">
                  <span className="text-xs uppercase tracking-[0.2em] text-gold">{phaseLabel(phase.phase, { totalWeeks: BRAND_BUILD_WEEKS })}</span>
                  <h3 className="mt-3 text-2xl font-semibold text-bone">{phase.title}</h3>
                  <p className="mt-2 text-ash">{phase.line}</p>
                  <ul className="mt-6 grid gap-x-6 gap-y-2.5 border-t border-white/10 pt-6 text-sm text-bone/85 sm:grid-cols-2">
                    {phase.items.map((item) => (
                      <li key={item} className="flex gap-3">
                        <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-gold/70" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            </li>
          ))}
          <li className="pt-4">
            <ButtonLink href={cta.href} className="w-full sm:w-auto">
              {cta.label}
            </ButtonLink>
          </li>
        </ol>
      </Container>
    </section>
  );
}
