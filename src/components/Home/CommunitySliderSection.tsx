"use client";

import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { motion } from "framer-motion";

type CommunityItem = {
  name: string;
  school: string;
  image: string;
  description: string;
  href: string;
};

const COMMUNITIES: CommunityItem[] = [
  {
    name: "UNILAG Community",
    school: "University of Lagos",
    image: "/images/community/UNILAG.png",
    description:
      "A vibrant space for students of University of Lagos to network, discover opportunities, and build meaningful connections.",
    href: "https://wa.link/qw19vz",
  },
  {
    name: "EUROPE Community",
    school: "Europe",
    image: "/images/community/EUROPE.png",
    description:
      "A growing space for students and young professionals across Europe to connect, learn, collaborate, and share opportunities.",
    href: "https://wa.link/zrbs5d",
  },
  {
    name: "DELSU Community",
    school: "Delta State University",
    image: "/images/community/DELSU.png",
    description:
      "Connect with students, creators, entrepreneurs, and opportunities within the Delta State University community.",
    href: "https://wa.link/971zre",
  },
  {
    name: "RSU Community",
    school: "Rivers State University",
    image: "/images/community/RSU.png",
    description:
      "Connect with ambitious students, creators, and entrepreneurs within the Rivers State University community.",
    href: "https://wa.link/i9yw1z",
  },
];

export default function CommunitySliderSection() {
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
      <div className="mx-auto max-w-6xl px-4 py-8 lg:max-w-[75%] sm:py-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-neutral md:text-sm">
              Communities
            </p>
            <h2 className="mt-4 text-[24px] text-primary sm:text-5xl md:text-[2.4rem]">
              Join A School Community.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[rgba(37,37,37,0.68)] md:text-sm">
              Connect with Ourtalento students in your school community.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              disabled={!canScrollPrev}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-primary bg-white-soft text-xl text-primary disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Previous community"
            >
              &larr;
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              disabled={!canScrollNext}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-primary bg-primary text-xl text-white disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Next community"
            >
              &rarr;
            </button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.35 }}
          className="mt-8"
        >
          <div className="overflow-hidden" ref={emblaRef}>
            <div className="-ml-4 flex">
              {COMMUNITIES.map((community) => (
                <div
                  key={community.name}
                  className="min-w-0 flex-[0_0_82%] pl-4 sm:flex-[0_0_48%] lg:flex-[0_0_32%]"
                >
                  <article className="flex h-full flex-col overflow-hidden rounded-[1.25rem] border-2 border-primary bg-white-soft/90">
                    <div className="h-32 overflow-hidden border-b-2 border-primary bg-[#efe4d7] sm:h-36">
                      <img
                        src={community.image}
                        alt={community.name}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[rgba(37,37,37,0.55)]">
                        {community.school}
                      </p>
                      <h3 className="mt-2 text-lg text-primary">
                        {community.name}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[rgba(37,37,37,0.68)]">
                        {community.description}
                      </p>
                      <div className="mt-auto pt-5">
                        <a
                          href={community.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex w-fit items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
                        >
                          Join Community
                        </a>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex justify-center gap-2">
            {COMMUNITIES.map((community, index) => (
              <button
                key={community.name}
                type="button"
                onClick={() => emblaApi?.scrollTo(index)}
                className={[
                  "h-2.5 w-8 rounded-full border border-primary transition-all",
                  selectedIndex === index ? "bg-primary" : "bg-transparent",
                ].join(" ")}
                aria-label={`Go to ${community.name}`}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
