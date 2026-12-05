import { Quote } from "lucide-react";
import { Accent, Container, SectionHeader } from "../primitives";
import { Reveal } from "../motion";

const TESTIMONIALS = [
  {
    quote:
      "Gaining that level of clarity within 30 minutes of flowing conversation that didn't even seem like a workshop is mind-blowing. I know this positioning is what I want, and it would withstand even the future. They know their onions.",
    name: "Precious I.",
    role: "Personal brand client",
    large: true,
  },
  {
    quote: "Thank you for the insightful sessions and teachings. I have literally figured out how to start.",
    name: "Abibat",
    role: "Ourtalento participant",
  },
  {
    quote:
      "One key thing the host kept insisting on was understanding your why. Though the context was personal branding and choosing a career path, it has cut across to other aspects of my life.",
    name: "Ehis",
    role: "Ourtalento participant",
  },
  {
    quote:
      "I felt stuck and reached out, and from the very first session it really felt therapeutic.",
    name: "Joyous Joy",
    role: "Ourtalento's first client",
  },
  {
    quote: "It was really an impactful experience. I'd love to know when you're doing the next one.",
    name: "Tejiri O.",
    role: "Workshop attendee, Abraka",
  },
];

export default function Testimonials() {
  return (
    <section className="py-28 sm:py-36">
      <Container>
        <SectionHeader
          eyebrow="Proof"
          title={
            <>
              Clarity they could <Accent>feel.</Accent>
            </>
          }
        />
        <div className="mt-16 columns-1 gap-4 md:columns-2 lg:columns-3 [&>*]:mb-4">
          {TESTIMONIALS.map((item, index) => (
            <Reveal key={item.name} delay={(index % 3) * 0.08} className="break-inside-avoid">
              <figure
                className={`rounded-[2rem] p-8 ring-1 ${
                  item.large ? "bg-gold text-on-gold ring-gold" : "bg-ink-900 text-bone ring-white/10"
                }`}
              >
                <Quote className={`size-7 ${item.large ? "text-on-gold/60" : "text-gold"}`} />
                <blockquote
                  className={`mt-6 leading-relaxed ${
                    item.large ? "font-serif-accent text-2xl" : "text-lg text-bone/85"
                  }`}
                >
                  “{item.quote}”
                </blockquote>
                <figcaption className="mt-8 text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className={item.large ? "text-on-gold/70" : "text-ash"}> · {item.role}</span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
