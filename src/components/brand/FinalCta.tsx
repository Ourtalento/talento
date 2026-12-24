import { Accent, ButtonLink, Container } from "./primitives";
import { Reveal } from "./motion";

export default function FinalCta({
  title,
  body = "Before you decide what your brand needs, take a moment to understand where it stands. The Brand Doctor helps you assess your brand, identify what needs attention and discover the next steps worth taking. Take the assessment and get personalised recommendations from Ourtalento.",
  ctaLabel = "Visit the Brand Doctor",
  ctaHref = "/brand-doctor",
}: {
  title?: React.ReactNode;
  body?: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <section className="px-3 pb-6 sm:px-6">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gold px-6 py-16 text-center sm:py-32">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,#fff3cf_0%,transparent_55%)] opacity-70" />
          <Container className="relative">
            <h2 className="mx-auto max-w-4xl text-5xl font-semibold leading-[0.95] text-on-gold sm:text-7xl">
              {title ?? (
                <>
                  Your next step starts with <Accent gold={false}>clarity.</Accent>
                </>
              )}
            </h2>
            <p className="mx-auto mt-8 max-w-xl text-lg text-on-gold/75">{body}</p>
            <div className="mt-10 flex justify-center">
              <ButtonLink href={ctaHref} variant="dark" size="lg">
                {ctaLabel}
              </ButtonLink>
            </div>
          </Container>
        </div>
      </Reveal>
    </section>
  );
}
