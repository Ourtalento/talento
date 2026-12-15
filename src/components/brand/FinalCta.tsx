import { Accent, ButtonLink, Container } from "./primitives";
import { Reveal } from "./motion";

export default function FinalCta({
  title,
  body = "Start with a Brand Audit: a focused 90-minute session on where your brand stands and how to change it. Sign up for Brand Build within 14 days and your audit fee is credited in full.",
  ctaLabel = "Book your Brand Audit · ₦24,700",
  ctaHref = "/start?offer=audit",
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
                  Your greatness is <Accent gold={false}>already decided.</Accent>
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
