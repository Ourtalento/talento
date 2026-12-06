"use client";

import { motion, useScroll, useSpring } from "framer-motion";
import { useRef } from "react";
import { BRAND_BUILD_WEEKS } from "../../lib/offers";
import { Accent, ButtonLink, Container, SectionHeader } from "./primitives";
import { Reveal } from "./motion";

export default function WeeksTimeline({
  cta = { label: "See Brand Build Coaching", href: "/brand-build" },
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
            eyebrow="Brand Build Coaching, week by week"
            title={
              <>
                Six weeks to a brand that <Accent>works for you.</Accent>
              </>
            }
            intro="One-on-one with Precious, with accountability every single week. Founders spend weeks 5 and 6 on offer design and monetisation."
          />
        </div>

        <ol ref={ref} className="relative space-y-4 pl-10">
          <span aria-hidden className="absolute bottom-2 left-[0.6875rem] top-2 w-px bg-white/10" />
          <motion.span
            aria-hidden
            style={{ scaleY }}
            className="absolute bottom-2 left-[0.6875rem] top-2 w-px origin-top bg-gradient-to-b from-gold-bright via-gold to-gold-deep"
          />
          {BRAND_BUILD_WEEKS.map((week, index) => (
            <li key={week.week} className="relative">
              <span
                aria-hidden
                className="absolute -left-10 top-7 grid size-6 place-items-center rounded-full bg-ink-950 ring-1 ring-gold/60"
              >
                <span className="size-2 rounded-full bg-gold" />
              </span>
              <Reveal delay={index * 0.04}>
                <div className="rounded-3xl bg-ink-900 p-7 ring-1 ring-white/10 transition-colors hover:ring-gold/30">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs uppercase tracking-[0.2em] text-gold">Week {week.week}</span>
                    {week.founder ? (
                      <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-ash ring-1 ring-white/10">
                        Founder track
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-3 text-2xl font-semibold text-bone">{week.title}</h3>
                  <p className="mt-2 text-ash">{week.outcome}</p>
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
