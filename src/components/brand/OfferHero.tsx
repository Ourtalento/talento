import type { ReactNode } from "react";
import { Accent, ButtonLink, Container, Eyebrow } from "./primitives";
import { Reveal } from "./motion";
import DollarPrice from "./DollarPrice";

export default function OfferHero({
  eyebrow,
  title,
  accent,
  intro,
  price,
  priceNote,
  usdPrice,
  usdPriceNote,
  cta,
  secondary,
  aside,
  longTitle = false,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  intro: string;
  price?: string;
  priceNote?: string;
  /** Shown under the naira price to visitors from dollar countries only. */
  usdPrice?: string;
  usdPriceNote?: string;
  cta: { label: string; href: string };
  secondary?: { label: string; href: string };
  aside?: ReactNode;
  /** A smaller size for headlines that run past a short phrase. */
  longTitle?: boolean;
}) {
  return (
    <section className="relative overflow-hidden pb-14 pt-32 sm:pb-24 sm:pt-48">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div
        aria-hidden
        className="absolute -top-48 left-1/3 h-[36rem] w-[50rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]"
      />
      <Container className="relative grid items-end gap-14 lg:grid-cols-[1.4fr_1fr]">
        <Reveal>
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1
            className={`mt-6 font-semibold text-bone ${
              longTitle ? "text-[clamp(2.5rem,5vw,4.5rem)] leading-[1]" : "text-[clamp(3rem,7vw,6rem)] leading-[0.95]"
            }`}
          >
            {title} <Accent>{accent}</Accent>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-ash sm:text-xl">{intro}</p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={cta.href} size="lg">
              {cta.label}
            </ButtonLink>
            {secondary ? (
              <ButtonLink href={secondary.href} variant="ghost" size="lg">
                {secondary.label}
              </ButtonLink>
            ) : null}
          </div>
        </Reveal>

        <Reveal delay={0.15}>
          {aside ?? (
            <div className="rounded-[2rem] bg-ink-900/80 p-8 ring-1 ring-white/10 backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.2em] text-smoke">Investment</p>
              <p className="mt-4 font-display text-6xl font-semibold text-bone">{price}</p>
              {priceNote ? <p className="mt-2 text-ash">{priceNote}</p> : null}
              {usdPrice ? (
                <DollarPrice className="mt-5 block border-t border-white/10 pt-5 font-display text-3xl font-semibold text-gold">
                  {usdPrice}
                  {usdPriceNote ? <span className="mt-1 block font-sans text-sm font-normal text-ash">{usdPriceNote}</span> : null}
                </DollarPrice>
              ) : null}
            </div>
          )}
        </Reveal>
      </Container>
    </section>
  );
}

export function IncludesGrid({
  title,
  items,
  outcome,
}: {
  title: ReactNode;
  items: readonly { name: string; line: string }[];
  outcome?: string;
}) {
  const threeUp = items.length % 3 === 0;
  return (
    <section className="py-14 sm:py-32">
      <Container>
        <h2 className="max-w-3xl text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">{title}</h2>
        <div className={`mt-10 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 sm:mt-14 sm:grid-cols-2 ${threeUp ? "lg:grid-cols-3" : ""}`}>
          {items.map((item, index) => (
            <div
              key={item.name}
              // An odd last card spans the row, so the grid never ends on a gap.
              className={`bg-ink-900 p-8 ${!threeUp && items.length % 2 === 1 && index === items.length - 1 ? "sm:col-span-2" : ""}`}
            >
              <Reveal delay={(index % 3) * 0.06}>
                <p className="font-serif-accent text-4xl italic text-gold/70">{String(index + 1).padStart(2, "0")}</p>
                <h3 className="mt-8 text-xl font-semibold text-bone">{item.name}</h3>
                <p className="mt-2 text-ash">{item.line}</p>
              </Reveal>
            </div>
          ))}
        </div>
        {outcome ? (
          <Reveal>
            <div className="mt-4 flex flex-col gap-3 rounded-[2rem] bg-gradient-to-r from-gold/[0.14] to-ink-900 p-8 ring-1 ring-gold/40 sm:flex-row sm:items-baseline sm:gap-8 sm:p-10">
              <p className="shrink-0 text-xs uppercase tracking-[0.2em] text-gold">Outcome</p>
              <p className="text-xl leading-relaxed text-bone sm:text-2xl">{outcome}</p>
            </div>
          </Reveal>
        ) : null}
      </Container>
    </section>
  );
}

export function Steps({ title, steps }: { title: ReactNode; steps: { name: string; line: string }[] }) {
  return (
    <section className="border-y border-white/10 bg-ink-900 py-14 sm:py-32">
      <Container>
        <h2 className="max-w-3xl text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">{title}</h2>
        <ol className="mt-10 grid gap-8 sm:mt-14 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.name}>
              <Reveal delay={index * 0.08}>
                <div className="flex items-center gap-4">
                  <span className="grid size-10 place-items-center rounded-full bg-gold font-display text-on-gold">
                    {index + 1}
                  </span>
                  <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-gold/40 to-transparent" />
                </div>
                <h3 className="mt-6 text-xl font-semibold text-bone">{step.name}</h3>
                <p className="mt-2 text-ash">{step.line}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
