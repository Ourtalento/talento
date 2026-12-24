"use client";

import { motion, useReducedMotion } from "framer-motion";
import { introDelay } from "../intro";
import { Accent, ButtonLink, Container } from "../primitives";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Hero() {
  const reduce = useReducedMotion();
  const wait = introDelay();
  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 28 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.9, delay: wait + delay, ease },
        };

  return (
    <section className="relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-44">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div
        aria-hidden
        className="absolute -top-40 left-1/2 h-[42rem] w-[60rem] -translate-x-1/2 rounded-full bg-gold/20 blur-[140px]"
      />

      <Container className="relative flex flex-col items-center text-center">
        <motion.p
          {...rise(0)}
          className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-xs text-ash ring-1 ring-white/10"
        >
          <span className="size-1.5 rounded-full bg-gold shadow-[0_0_12px_#f5b83d]" />
          Brand Consulting &amp; Coaching Firm
        </motion.p>

        <motion.h1
          {...rise(0.08)}
          className="mt-8 max-w-5xl text-[clamp(2.75rem,8vw,6.75rem)] font-semibold leading-[0.95] text-bone"
        >
          It is impossible for you not to be <Accent>great.</Accent>
        </motion.h1>

        <motion.p {...rise(0.18)} className="mt-8 max-w-2xl text-lg leading-relaxed text-ash sm:text-xl">
          From understanding your brand to communicating it and building your community, we help
          founders, small business owners and creatives build brands people recognise, trust and
          buy from always.
        </motion.p>

        <motion.div {...rise(0.28)} className="mt-10 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <ButtonLink href="/brand-doctor" size="lg">
            Visit the Brand Doctor
          </ButtonLink>
          <ButtonLink href="/brand-sprint" variant="ghost" size="lg">
            Join the Next Brand Sprint
          </ButtonLink>
        </motion.div>
      </Container>
    </section>
  );
}
