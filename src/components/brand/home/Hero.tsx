"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { Accent, ButtonLink, Container } from "../primitives";
import { PILLARS } from "../../../lib/offers";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Hero() {
  const reduce = useReducedMotion();
  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 28 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.9, delay, ease },
        };

  return (
    <section className="relative flex min-h-[100svh] items-center overflow-hidden pb-20 pt-36">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div
        aria-hidden
        className="absolute -top-40 left-1/2 h-[42rem] w-[60rem] -translate-x-1/2 rounded-full bg-gold/20 blur-[140px]"
      />
      <div
        aria-hidden
        className="absolute -bottom-60 right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-gold-deep/20 blur-[120px]"
      />

      <Container className="relative grid items-center gap-16 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <motion.p
            {...rise(0)}
            className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-xs text-ash ring-1 ring-white/10"
          >
            <span className="size-1.5 rounded-full bg-gold shadow-[0_0_12px_#f5b83d]" />
            Personal brand consulting · Built on the T.R.U.E. Method™
          </motion.p>

          <motion.h1
            {...rise(0.08)}
            className="mt-8 text-[clamp(3.25rem,9vw,7.5rem)] font-semibold leading-[0.92] text-bone"
          >
            Impossible
            <br />
            not to be <Accent>great.</Accent>
          </motion.h1>

          <motion.p {...rise(0.18)} className="mt-8 max-w-xl text-lg leading-relaxed text-ash sm:text-xl">
            We build the identity, visibility and value that turn your talent into a
            future you can count on. Join Ourtalento, and greatness stops being a hope
            and becomes the plan.
          </motion.p>

          <motion.div {...rise(0.28)} className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/register?offer=audit" size="lg">
              Book your audit · ₦25,000
            </ButtonLink>
            <ButtonLink href="/brand-build" variant="ghost" size="lg">
              See Brand Build
            </ButtonLink>
          </motion.div>
        </div>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 40, rotate: -2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 1.1, delay: 0.35, ease }}
          className="relative mx-auto w-full max-w-md"
        >
          <div className="rounded-[2rem] bg-gradient-to-b from-white/15 to-white/[0.02] p-px">
            <div className="rounded-[2rem] bg-ink-900/90 p-7 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <p className="text-sm text-ash">Your greatness, locked</p>
                <p className="font-serif-accent text-2xl italic text-gold">4/4</p>
              </div>
              <ul className="mt-6 space-y-3">
                {PILLARS.map((pillar, index) => (
                  <motion.li
                    key={pillar.key}
                    initial={reduce ? false : { opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.7 + index * 0.18, duration: 0.6, ease }}
                    className="flex items-center gap-4 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold text-on-gold">
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                    <span>
                      <span className="block font-display text-lg text-bone">{pillar.name}</span>
                      <span className="block text-sm text-ash">{pillar.line}</span>
                    </span>
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>
          <div
            aria-hidden
            className="absolute -bottom-6 -left-6 -z-10 h-full w-full rounded-[2rem] ring-1 ring-gold/20"
          />
        </motion.div>
      </Container>
    </section>
  );
}
