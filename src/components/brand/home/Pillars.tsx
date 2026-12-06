import { Fingerprint, Eye, Gem, Repeat } from "lucide-react";
import { PILLARS } from "../../../lib/offers";
import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal, SpotlightCard } from "../motion";

const ICONS = { identity: Fingerprint, visibility: Eye, value: Gem, accountability: Repeat };
const SPANS = ["lg:col-span-7", "lg:col-span-5", "lg:col-span-5", "lg:col-span-7"];

export default function Pillars() {
  return (
    <section className="py-16 sm:py-36">
      <Container>
        <SectionHeader
          eyebrow="Why greatness becomes inevitable"
          title={
            <>
              Four pillars. <Accent>Locked in.</Accent>
            </>
          }
          intro="Every Ourtalento client leaves with all four in place. With them, greatness isn't a maybe. It's what happens next."
        />

        <div className="mt-10 sm:mt-16 grid gap-4 lg:grid-cols-12">
          {PILLARS.map((pillar, index) => {
            const Icon = ICONS[pillar.key];
            return (
              <Reveal key={pillar.key} delay={index * 0.08} className={SPANS[index]}>
                <SpotlightCard className="group h-full rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10 transition-colors hover:ring-gold/30 sm:p-10">
                  <div className="flex items-start justify-between">
                    <span className="grid size-14 place-items-center rounded-2xl bg-gold/10 text-gold ring-1 ring-gold/20">
                      <Icon className="size-6" />
                    </span>
                    <span className="font-serif-accent text-5xl italic text-white/10 transition-colors group-hover:text-gold/40">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-14 text-3xl font-semibold text-bone sm:text-4xl">{pillar.name}</h3>
                  <p className="mt-3 text-lg text-bone/80">{pillar.line}</p>
                  <p className="mt-2 max-w-md text-ash">{pillar.detail}</p>
                </SpotlightCard>
              </Reveal>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
