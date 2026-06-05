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
      "The Poison event lived up to its name it was peculiar, intense, and deeply thought provoking. But beyond the title, it became a space for honest expression and raw conversations. From my lens as a photographer, I can confidently say it was one of a kind.\n\nWe came with poison… and left with bread. 😌✌🏼",
    name: "Henry O.",
    role: "Photographer",
    accentClass: "bg-block-orange",
  },
  {
    quote:
      "I’m blessed to be the first person to experience Ourtalento. I met Precious in an event last year and we spoke for a while. Later this year, I felt stuck and reached out and from the very first session, it really felt therapeutic.\n\nYou should be part of this community!",
    name: "Joyous Joy",
    role: "Ourtalento Participant",
    accentClass: "bg-block-blue",
  },
  {
    quote:
      "It was honestly an amazing session.\n\nMy questions were answered and I know this positioning is definitely what I want and would withstand even the future.\n\nGaining that level of clarity within 30 minutes of flowing conversations that didn't even seem like a workshop is mind-blowing.\n\nI strongly recommend to anyone looking to build a solid personal brand 💯\n\nThey know their onions.",
    name: "Precious I.",
    role: "Personal Brand Builder",
    accentClass: "bg-block-green",
  },
  {
    quote:
      "Thank you for the insightful sessions and teachings, I have literally figured out how to start.",
    name: "Abibat",
    role: "Ourtalento Participant",
    accentClass: "bg-primary",
  },
  {
    quote:
      "Hiii, I really loved the last Ourtalento session that was hosted in Abraka. It was really an impactful experience and would really love to know when you guys are doing the next one fr fr 🫡❤️❤️",
    name: "Tejiri O.",
    role: "Ourtalento Participant",
    accentClass: "bg-block-orange",
  },
  {
    quote:
      "I loved how this session was thoughtfully structured and packed with insights I could immediately apply. One key thing the host kept insisting on was understanding your why, and though the context was on personal branding and choosing a career path, I noticed it has cut across to other aspects of my life.",
    name: "Ehis",
    role: "Ourtalento Participant",
    accentClass: "bg-block-blue",
  },
  {
    quote:
      "For me, Ourtalento was an open conversation between people from different places. Everyone would allow you speak to your heart content. All we talked about was focused on a subject that brought out points, questions were asked as well, making it more productive.",
    name: "Austin",
    role: "Ourtalento Participant",
    accentClass: "bg-block-green",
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
            <h2 className="mt-4 text-[24px] text-primary md:text-[2.4rem]">
              What People Say
              <br />
              About The Ourtalento Experience.
            </h2>
            <p className="mt-2 text-sm md:text-base leading-relaxed text-[rgba(37,37,37,0.68)]">
              Stories from young people building clarity, skills, confidence, and a better future who have encountered Ourtalento.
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
                  <article className="flex h-full max-h-90 flex-col overflow-y-auto rounded-3xl border-2 border-primary bg-white-soft/90 p-4 sm:max-h-none sm:rounded-4xl sm:p-8">
                    <div className="flex items-center justify-between gap-4">
                      <span
                        className={[
                          "inline-flex rounded-full px-3 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-white sm:px-4 sm:py-2 sm:text-xs",
                          testimonial.accentClass,
                        ].join(" ")}
                      >
                        Testimonial
                      </span>
                      <div className="flex gap-1 text-base leading-none text-[#FFD700] sm:text-xl">
                        <span>★</span>
                        <span>★</span>
                        <span>★</span>
                        <span>★</span>
                        <span>★</span>
                      </div>
                    </div>

                    <p className="mt-5 text-sm leading-relaxed text-primary sm:mt-8 sm:text-[1.5rem] md:text-lg">
                      “{testimonial.quote}”
                    </p>

                    <div className="mt-auto border-t-2 border-primary pt-4 sm:pt-6">
                      <p className="text-sm md:text-base font-semibold text-primary">
                        {testimonial.name}
                      </p>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-[rgba(37,37,37,0.55)]">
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
