"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Quote } from "lucide-react";

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  featured?: boolean;
};

export function TestimonialCard({ item, className = "" }: { item: Testimonial; className?: string }) {
  return (
    <figure
      className={`flex h-full flex-col rounded-[2rem] p-7 ring-1 sm:p-8 ${
        item.featured ? "bg-gold text-on-gold ring-gold" : "bg-ink-900 text-bone ring-white/10"
      } ${className}`}
    >
      <Quote className={`size-7 shrink-0 ${item.featured ? "text-on-gold/60" : "text-gold"}`} />
      <blockquote
        className={`mt-6 flex-1 leading-relaxed ${item.featured ? "font-serif-accent text-xl sm:text-2xl" : "text-base text-bone/85 sm:text-lg"}`}
      >
        “{item.quote}”
      </blockquote>
      <figcaption className="mt-8 text-sm">
        <span className="block font-medium">{item.name}</span>
        <span className={item.featured ? "text-on-gold/70" : "text-ash"}>{item.role}</span>
      </figcaption>
    </figure>
  );
}

/** Mobile: swipe between testimonials, with the next one peeking in. */
export default function TestimonialCarousel({ items }: { items: Testimonial[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const slides = [...element.children] as HTMLElement[];
        const center = element.scrollLeft + element.clientWidth / 2;
        let closest = 0;
        slides.forEach((slide, index) => {
          const distance = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center);
          const best = Math.abs(slides[closest].offsetLeft + slides[closest].offsetWidth / 2 - center);
          if (distance < best) closest = index;
        });
        setActive(closest);
      });
    };
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      element.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const goTo = (index: number) => {
    const element = track.current;
    const slide = element?.children[index] as HTMLElement | undefined;
    if (!element || !slide) return;
    element.scrollTo({ left: slide.offsetLeft - (element.clientWidth - slide.offsetWidth) / 2, behavior: "smooth" });
  };

  return (
    <div aria-roledescription="carousel" aria-label="What clients say">
      <div ref={track} className="snap-carousel -mx-5 flex gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8">
        {items.map((item, index) => (
          <div
            key={item.name}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
            className={`w-[86%] shrink-0 snap-center transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              index === active ? "opacity-100" : "scale-[0.96] opacity-45"
            }`}
          >
            <TestimonialCard item={item} />
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-4">
        <p className="font-display text-sm tabular-nums text-bone">
          {String(active + 1).padStart(2, "0")}
          <span className="text-smoke"> / {String(items.length).padStart(2, "0")}</span>
        </p>
        <div className="relative h-px flex-1 overflow-hidden bg-white/15">
          <span
            className="absolute inset-y-0 left-0 bg-gold transition-[width] duration-500 ease-out"
            style={{ width: `${((active + 1) / items.length) * 100}%` }}
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => goTo(Math.max(active - 1, 0))}
            disabled={active === 0}
            aria-label="Previous testimonial"
            className="grid size-11 place-items-center rounded-full text-bone ring-1 ring-white/15 transition active:scale-95 disabled:opacity-30"
          >
            <ArrowLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => goTo(Math.min(active + 1, items.length - 1))}
            disabled={active === items.length - 1}
            aria-label="Next testimonial"
            className="grid size-11 place-items-center rounded-full bg-gold text-on-gold transition active:scale-95 disabled:opacity-30"
          >
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
