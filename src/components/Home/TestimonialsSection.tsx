"use client";

import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { motion } from "framer-motion";

type Testimonial = {
  quote: string;
  name: string;
  role: string;
  accentClass: string;
};

const TESTIMONIALS: Testimonial[] = [
  {
    quote:
      "Talento gave me language for things I had been feeling for years. I stopped drifting and started making decisions with real clarity.",
    name: "Ada N.",
    role: "Final Year Student",
    accentClass: "bg-block-orange",
  },
  {
    quote:
      "The sessions challenged me to slow down, reflect, and build a life that actually fits who I am, not just what people expect from me.",
    name: "Daniel O.",
    role: "Young Professional",
    accentClass: "bg-block-blue",
  },
  {
    quote:
      "What stood out for me was the accountability. It was not just inspiring, it was structured enough to help me follow through.",
    name: "Miriam E.",
    role: "Graduate Trainee",
    accentClass: "bg-block-green",
  },
  {
    quote:
      "I came for direction, but I left with better habits, better questions, and a stronger sense of identity than I had before.",
    name: "Tobi A.",
    role: "Creator",
    accentClass: "bg-primary",
  },
];

export default function TestimonialsSection() {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: true,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;

    const updateState = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };

    updateState();
    emblaApi.on("select", updateState);
    emblaApi.on("reInit", updateState);

    return () => {
      emblaApi.off("select", updateState);
      emblaApi.off("reInit", updateState);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;

    const autoplay = window.setInterval(() => {
      emblaApi.scrollNext();
    }, 4500);

    return () => {
      window.clearInterval(autoplay);
    };
  }, [emblaApi]);

  return (
    <section>
      <div className="mx-auto max-w-6xl lg:max-w-[75%] px-4 py-10 sm:py-16">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs md:text-sm font-semibold uppercase tracking-[0.24em] text-neutral">
              Testimonials
            </p>
            <h2 className="mt-4 text-3xl text-primary md:text-[2.4rem]">
              What People Say
              <br />
              About The Talento Experience.
            </h2>
            <p className="mt-2 text-sm md:text-base leading-relaxed text-[rgba(37,37,37,0.68)]">
              A few sample stories for now. This section is set up as a working
              carousel and can be replaced with real participant testimonials at
              any time.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary bg-white-soft text-2xl text-primary"
              aria-label="Previous testimonial"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary bg-primary text-2xl text-white"
              aria-label="Next testimonial"
            >
              →
            </button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35 }}
          className="mt-8 sm:mt-12"
        >
          <div className="overflow-hidden" ref={emblaRef}>
            <div className="-ml-5 flex">
              {TESTIMONIALS.map((testimonial) => (
                <div
                  key={`${testimonial.name}-${testimonial.role}`}
                  className="min-w-0 flex-[0_0_92%] pl-5 sm:flex-[0_0_70%] lg:flex-[0_0_50%]"
                >
                  <article className="flex h-full flex-col rounded-[2rem] border-2 border-primary bg-white-soft/90 p-6 sm:p-8">
                    <div className="flex items-center justify-between gap-4">
                      <span
                        className={[
                          "inline-flex rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white",
                          testimonial.accentClass,
                        ].join(" ")}
                      >
                        Testimonial
                      </span>
                      <div className="flex gap-1 text-xl leading-none text-primary">
                        <span>★</span>
                        <span>★</span>
                        <span>★</span>
                        <span>★</span>
                        <span>★</span>
                      </div>
                    </div>

                    <p className="mt-8 text-2xl leading-relaxed text-primary sm:text-[1.5rem]">
                      “{testimonial.quote}”
                    </p>

                    <div className="mt-auto border-t-2 border-primary pt-6">
                      <p className="text-xl font-semibold text-primary">
                        {testimonial.name}
                      </p>
                      <p className="mt-2 text-sm font-semibold uppercase tracking-[0.16em] text-[rgba(37,37,37,0.55)]">
                        {testimonial.role}
                      </p>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex justify-center gap-2">
            {TESTIMONIALS.map((testimonial, index) => (
              <button
                key={testimonial.name}
                type="button"
                onClick={() => emblaApi?.scrollTo(index)}
                className={[
                  "h-2.5 w-10 rounded-full border border-primary transition-all",
                  selectedIndex === index ? "bg-primary" : "bg-transparent",
                ].join(" ")}
                aria-label={`Go to testimonial ${index + 1}`}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
