"use client";

import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { motion } from "framer-motion";

type EventItem = {
  title: string;
  type: "Upcoming" | "Past";
  date: string;
  location: string;
  image: string;
  description: string;
};

const EVENTS: EventItem[] = [
  {
    title: "Passion to Identity",
    type: "Past",
    date: "February 14th, 2026",
    location: "Virtual Event",
    image: "/images/events/e1.png",
    description:
      "A thoughtful discussion on how to move beyond interests, ideas, and ambition into clarity about who you’re becoming. It is a session for students and young professionals who feel driven, talented, but unsure how to translate passion into something real.",
  },
  {
    title: "Poison",
    type: "Past",
    date: "January 17th, 2026",
    location: "Delta, Nigeria",
    image: "/images/events/e2.png",
    description:
      "A 90-minute interactive conversation with Precious Evans on how many students have lost awareness of their identity and dreams, settling for lives they did not consciously choose.",
  },
  {
    title: "Who Am I?",
    type: "Past",
    date: "April 19th, 2026",
    location: "Virtual Event",
    image: "/images/events/e3.png",
    description:
      "A clarity event hosted by Ifeanyichukwu, Talento UNILAG Community Manager. This was the first series of Birth Pangs and served as a clarity session for the community managers in the University of Lagos, helping them better understand who they are and their identity.",
  },
];

export default function EventsSliderSection() {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  useEffect(() => {
    if (!emblaApi) return;

    const updateState = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
      setCanScrollPrev(emblaApi.canScrollPrev());
      setCanScrollNext(emblaApi.canScrollNext());
    };

    updateState();
    emblaApi.on("select", updateState);
    emblaApi.on("reInit", updateState);

    return () => {
      emblaApi.off("select", updateState);
      emblaApi.off("reInit", updateState);
    };
  }, [emblaApi]);

  return (
    <section>
      <div className="mx-auto max-w-6xl lg:max-w-[75%] px-4 py-10 sm:py-12">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs md:text-sm font-semibold uppercase tracking-[0.24em] text-neutral">
              Events
            </p>
            <h2 className="mt-4 text-[24px] text-primary sm:text-5xl md:text-[2.4rem]">
              See What’s Coming
              <br />
              And What Already Happened.
            </h2>
            <p className="mt-2 text-xs md:text-sm leading-relaxed text-[rgba(37,37,37,0.68)]">
              What's coming next? See upcoming sessions and past experiences from the Talento community.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              disabled={!canScrollPrev}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary bg-white-soft text-2xl text-primary disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Previous event"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              disabled={!canScrollNext}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary bg-primary text-2xl text-white disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Next event"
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
              {EVENTS.map((event) => (
                <div
                  key={`${event.title}-${event.date}`}
                  className="min-w-0 flex-[0_0_88%] pl-5 sm:flex-[0_0_68%] lg:flex-[0_0_50%]"
                >
                  <article className="flex h-full flex-col overflow-hidden rounded-[2rem] border-2 border-primary bg-white-soft/90">
                    <div className="h-64 overflow-hidden rounded-t-[1.85rem] border-b-2 border-primary bg-[#efe4d7]">
                      <img
                        src={event.image}
                        alt={event.title}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex flex-1 flex-col p-6 sm:p-8">
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          className={[
                            "inline-flex rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em]",
                            event.type === "Upcoming"
                              ? "bg-block-green text-white"
                              : "bg-block-orange text-white",
                          ].join(" ")}
                        >
                          {event.type}
                        </span>
                        <p className="text-sm font-semibold text-neutral">
                          {event.date}
                        </p>
                      </div>

                      <h3 className="mt-5 text-3xl text-primary">
                        {event.title}
                      </h3>

                      <p className="mt-2 text-sm font-semibold uppercase tracking-[0.16em] text-[rgba(37,37,37,0.5)]">
                        {event.location}
                      </p>

                      <p className="mt-5 text-base leading-relaxed text-[rgba(37,37,37,0.72)] sm:text-lg">
                        {event.description}
                      </p>

                      <div className="mt-auto pt-6">
                        <button className="inline-flex w-fit items-center justify-center rounded-full border-2 border-primary px-6 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white">
                          Access Recording
                        </button>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex justify-center gap-2">
            {EVENTS.map((event, index) => (
              <span
                key={event.title}
                className={[
                  "h-2.5 w-10 rounded-full border border-primary transition-all",
                  selectedIndex === index ? "bg-primary" : "bg-transparent",
                ].join(" ")}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
