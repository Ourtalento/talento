import { Check } from "lucide-react";
import { OFFERS, getSprintCta } from "../../lib/offers";
import { Accent, ButtonLink, Container, SectionHeader } from "./primitives";
import { Reveal, SpotlightCard } from "./motion";
import DollarPrice from "./DollarPrice";

export default function OfferLadder({ showHeader = true }: { showHeader?: boolean }) {
  return (
    <section id="offers" className="scroll-mt-28 pb-6 pt-16 sm:py-36">
      <Container>
        {showHeader ? (
          <SectionHeader
            eyebrow="Work with us"
            title={
              <>
                Three options. <Accent>One direction.</Accent>
              </>
            }
            intro="Start wherever you are. Build your brand foundation with a cohort in Brand Sprint, build it one-on-one in Brand Build, or keep growing in the Growth Circle."
          />
        ) : null}

        <div className="mt-10 sm:mt-16 grid gap-4 lg:grid-cols-3 lg:items-stretch">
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
                {offer.featured ? (
                  <span className="mb-6 self-start rounded-full bg-gold px-3 py-1 text-xs font-medium text-on-gold">
                    Flagship
                  </span>
                ) : null}

                <h3 className="text-3xl font-semibold text-bone">{offer.name}</h3>
                <p className="mt-2 font-serif-accent text-xl italic text-gold">{offer.tagline}</p>

                <div className="mt-8">
                  <span className="block font-display text-5xl font-semibold text-bone">{offer.priceLabel}</span>
                  <span className="mt-2 block text-sm text-ash">{offer.priceNote}</span>
                  <DollarPrice className="mt-3 block font-display text-2xl font-semibold text-gold">
                    {offer.usdPriceLabel}
                    <span className="ml-2 font-sans text-sm font-normal text-ash">{offer.usdPriceNote}</span>
                  </DollarPrice>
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

                <div className="mt-auto pt-8">
                  <div className="rounded-2xl bg-white/[0.03] p-5 ring-1 ring-white/10">
                    <p className="text-xs uppercase tracking-[0.2em] text-gold">Outcome</p>
                    <p className="mt-2 text-sm leading-relaxed text-bone/85">{offer.outcome}</p>
                  </div>
                  <p className="mb-4 mt-6 text-xs text-ash">{offer.hook}</p>
                  <ButtonLink
                    href={(offer.code === "audit" ? getSprintCta() : offer.cta).href}
                    variant={offer.featured ? "gold" : "ghost"}
                    className="w-full"
                  >
                    {(offer.code === "audit" ? getSprintCta() : offer.cta).label}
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
