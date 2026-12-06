import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal } from "../motion";
import TestimonialCarousel, { TestimonialCard, type Testimonial } from "./TestimonialCarousel";

// From preciousevans.com, plus Tejiri from an Ourtalento workshop.
const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      "If I'm being genuine, I have never seen anyone coach on Personal Branding as you do. Your framework is so unique and easy. Love it, Evans!",
    name: "Iheanacho Precious",
    role: "Lead, DonJed Energy",
    featured: true,
  },
  {
    quote:
      "Before our session started, right from the first conversation, Precious was already dropping insights and these are things I am still running with till today. In the beginning I was like, is this a therapy session because it was that deep. It wasn't branding on the surface, it was psychological. Talking with Precious helps.",
    name: "Joyous Joy",
    role: "Event Host & Founder, Legacy Gathering",
  },
  {
    quote: "Precious is really good at strategy & Consulting. That is his field and strength for sure!",
    name: "Mary Okon",
    role: "Host, MWTV Podcast & Speaker",
  },
  {
    quote:
      "Working with Precious is always beautiful and exciting. His energy and commitment is really inspiring. After one call I knew I want to work with him and I did.",
    name: "Massa",
    role: "Founder, Luminous Scrubs (US)",
  },
  {
    quote:
      "Precious is daring and very persistent. The way he reached out and got into the company showed how daring and unique he is.",
    name: "Victor Okafor",
    role: "Managing Partner, Jali",
  },
  {
    quote: "It was really an impactful experience. I'd love to know when you're doing the next one.",
    name: "Tejiri O.",
    role: "Workshop attendee, Abraka",
  },
];

export default function Testimonials() {
  return (
    <section className="overflow-hidden py-16 sm:py-36">
      <Container>
        <SectionHeader
          eyebrow="Proof"
          title={
            <>
              Clarity they could translate to <Accent>actionable steps.</Accent>
            </>
          }
        />

        <div className="mt-10 md:hidden">
          <TestimonialCarousel items={TESTIMONIALS} />
        </div>

        <div className="mt-16 hidden columns-2 gap-4 md:block lg:columns-3 [&>*]:mb-4">
          {TESTIMONIALS.map((item, index) => (
            <Reveal key={item.name} delay={(index % 3) * 0.08} className="break-inside-avoid">
              <TestimonialCard item={item} className="card-lift" />
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
