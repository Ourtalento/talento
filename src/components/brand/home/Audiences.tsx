import { AUDIENCES } from "../../../lib/offers";
import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal } from "../motion";

export default function Audiences() {
  return (
    <section className="border-y border-white/10 bg-ink-900 py-16 sm:py-36">
      <Container>
        <SectionHeader
          eyebrow="Who we build for"
          title={
            <>
              Brands people recognise, trust and <Accent>buy from.</Accent>
            </>
          }
        />
        <div className="mt-10 sm:mt-16 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 md:grid-cols-3">
          {AUDIENCES.map((audience, index) => (
            <div key={audience.name} className="bg-ink-900 p-8 sm:p-10">
              <Reveal delay={index * 0.08}>
                <p className="font-serif-accent text-6xl italic text-gold/70">0{index + 1}</p>
                <h3 className="mt-10 text-3xl font-semibold text-bone">{audience.name}</h3>
                <p className="mt-4 text-lg leading-relaxed text-ash">{audience.line}</p>
              </Reveal>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
