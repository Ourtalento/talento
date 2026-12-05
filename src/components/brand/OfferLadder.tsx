import { Check } from "lucide-react";
import { OFFERS } from "../../lib/offers";
import { Accent, ButtonLink, Container, SectionHeader } from "./primitives";
import { Reveal, SpotlightCard } from "./motion";

export default function OfferLadder({ showHeader = true }: { showHeader?: boolean }) {
  return (
    <section id="offers" className="scroll-mt-28 py-28 sm:py-36">
      <Container>
        {showHeader ? (
          <SectionHeader
            eyebrow="The path to greatness"
            title={
              <>
                Three steps. <Accent>One direction.</Accent>
              </>
            }
            intro="Start with clarity, build the brand, then stay in the room that keeps you growing. Every step is built on the T.R.U.E. Method™."
          />
        ) : null}

        <div className="mt-16 grid gap-4 lg:grid-cols-3 lg:items-stretch">
          {OFFERS.map((offer, index) => (
            <Reveal key={offer.code} delay={index * 0.1} className="h-full">
              <SpotlightCard
                as="article"
                className={`flex h-full flex-col rounded-[2rem] p-8 sm:p-10 ${
                  offer.featured
                    ? "bg-gradient-to-b from-gold/[0.12] to-ink-900 ring-1 ring-gold/50 lg:-my-6 lg:py-14"
                    : "bg-ink-900 ring-1 ring-white/10"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs uppercase tracking-[0.2em] text-smoke">
                    Step {index + 1} · {offer.stage}
                  </p>
                  {offer.featured ? (
                    <span className="rounded-full bg-gold px-3 py-1 text-xs font-medium text-on-gold">
                      Flagship
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-6 text-3xl font-semibold text-bone">{offer.name}</h3>
                <p className="mt-2 font-serif-accent text-xl italic text-gold">{offer.tagline}</p>

                <div className="mt-8 flex items-baseline gap-3">
                  <span className="font-display text-5xl font-semibold text-bone">{offer.priceLabel}</span>
                  <span className="text-sm text-ash">{offer.priceNote}</span>
                </div>
                <p className="mt-4 text-ash">{offer.summary}</p>

                <ul className="mt-8 space-y-3 border-t border-white/10 pt-8">
                  {offer.includes.map((item) => (
                    <li key={item} className="flex gap-3 text-sm text-bone/85">
                      <Check className="mt-0.5 size-4 shrink-0 text-gold" />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-10">
                  <p className="mb-4 text-xs text-ash">{offer.hook}</p>
                  <ButtonLink
                    href={offer.cta.href}
                    variant={offer.featured ? "gold" : "ghost"}
                    className="w-full"
                  >
                    {offer.cta.label}
                  </ButtonLink>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
