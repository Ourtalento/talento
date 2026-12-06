import { TRUE_METHOD } from "../../../lib/offers";
import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal } from "../motion";

export default function Method() {
  return (
    <section className="relative overflow-hidden bg-ink-900 py-16 sm:py-36">
      <div aria-hidden className="absolute -left-40 top-1/3 h-96 w-96 rounded-full bg-gold/10 blur-[120px]" />
      <Container className="relative">
        <SectionHeader
          eyebrow="Our method"
          title={
            <>
              The T.R.U.E. Method<span className="align-super text-2xl">™</span>
              <br />
              behind every <Accent>outcome.</Accent>
            </>
          }
          intro="One proven framework runs through every audit, every coaching engagement and every session. It's how we make greatness repeatable."
        />

        <ol className="mt-10 sm:mt-16 grid gap-px overflow-hidden rounded-[2rem] bg-white/10 ring-1 ring-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {TRUE_METHOD.map((step, index) => (
            <li key={step.letter} className="group relative bg-ink-900 p-8 transition-colors hover:bg-ink-850">
              <Reveal delay={index * 0.08}>
                <span className="block font-display text-[7rem] font-semibold leading-none text-transparent [-webkit-text-stroke:1px_rgba(245,184,61,0.55)] transition-colors duration-500 group-hover:text-gold">
                  {step.letter}
                </span>
                <h3 className="mt-8 text-2xl font-semibold text-bone">{step.word}</h3>
                <p className="mt-3 text-ash">{step.line}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
