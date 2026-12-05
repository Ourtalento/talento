import { Accent, ButtonLink, Container, Eyebrow } from "../primitives";
import { Reveal } from "../motion";

export default function Founder() {
  return (
    <section className="py-28 sm:py-36">
      <Container className="grid items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
        <Reveal>
          <div className="relative">
            <div className="overflow-hidden rounded-[2rem] ring-1 ring-white/10">
              <img
                src="/images/peman.jpg"
                alt="Precious Evans, founder of Ourtalento"
                className="aspect-[4/5] w-full object-cover object-top grayscale"
              />
              <div aria-hidden className="absolute inset-0 rounded-[2rem] bg-gradient-to-t from-ink-950 via-transparent to-gold/10 mix-blend-normal" />
            </div>
            <div className="absolute bottom-6 left-6 right-6 rounded-2xl bg-ink-950/70 p-5 ring-1 ring-white/10 backdrop-blur-md">
              <p className="font-display text-xl text-bone">Precious Evans</p>
              <p className="text-sm text-ash">Founder · Personal Brand Strategist</p>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <Eyebrow>Your strategist</Eyebrow>
          <h2 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl lg:text-6xl">
            Built by someone who <Accent>refused to stay small.</Accent>
          </h2>
          <div className="mt-8 space-y-5 text-lg leading-relaxed text-ash">
            <p>
              Precious Evans is a personal brand strategist and educator helping ambitious
              people build influence, attract opportunities and get paid for who they are.
            </p>
            <p>
              Ourtalento wasn&apos;t born from theory. Precious built and lost communities,
              co-founded a startup that didn&apos;t survive, and kept going until the system
              worked. A 1,000-day publishing streak later, that system is the T.R.U.E.
              Method™, and it&apos;s what every client gets.
            </p>
          </div>
          <div className="mt-10">
            <ButtonLink href="https://preciousevans.com" variant="ghost">
              More about Precious
            </ButtonLink>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
