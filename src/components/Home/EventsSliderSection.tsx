"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { motion } from "framer-motion";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import AccountabilityRegistrationModal from "./AccountabilityRegistrationModal";
import { PERSONAL_BRANDING_WORKSHOP } from "../../lib/events/personal-branding-workshop";

type EventItem = {
  title: string;
  type: "Upcoming" | "Ongoing" | "Past";
  date: string;
  location: string;
  image: string;
  description: string;
  recordingUrl?: string;
  detailsUrl?: string;
  ctaLabel?: string;
  registration?: boolean;
};

const EVENTS: EventItem[] = [
  {
    title: "Accountability: The Framework For Growth",
    type: "Upcoming",
    date: "Friday, 27 November 2026 · 8:00PM WAT",
    location: "Live on YouTube with Precious Evans",
    image: "/images/events/accountability-workshop.jpg",
    registration: true,
    description: "A live 60-minute workshop to understand accountability and structures for growth. Leave with your 90-day growth plan, broken into monthly, weekly and daily actions.",
  },
  {
    title: "The Personal Branding Workshop",
    type: "Ongoing",
    date: "October 2026",
    location: "Online",
    image: PERSONAL_BRANDING_WORKSHOP.image,
    detailsUrl: "/events/personal-branding-workshop",
    ctaLabel: "View Event Details",
    description:
      "A one-day practical workshop for young entrepreneurs and creatives to clarify their personal brand, improve their online positioning, create useful content, and leave with a practical 30-day action plan.",
  },
  {
    title: "Command the Room",
    type: "Past",
    date: "August 2026",
    location: "Virtual Event",
    image: "/images/events/ctr.jpg",
    detailsUrl: "/communicationmasterclass",
    ctaLabel: "View Event Details",
    description:
      "Command the Room is a 4-week live virtual practical masterclass for people who are ready to turn communication into their most powerful career and business asset.",
  },
  {
    title: "Passion to Identity",
    type: "Past",
    date: "February 14th, 2026",
    location: "Virtual Event",
    image: "/images/events/e1.png",
    recordingUrl:
      "https://www.youtube.com/results?search_query=Talento+Passion+to+Identity",
    description:
      "A thoughtful discussion on how to move beyond interests, ideas, and ambition into clarity about who you’re becoming. It is a session for students and young professionals who feel driven, talented, but unsure how to translate passion into something real.",
  },
  {
    title: "Poison",
    type: "Past",
    date: "January 17th, 2026",
    location: "Delta, Nigeria",
    image: "/images/events/e2.png",
    recordingUrl: "https://www.youtube.com/results?search_query=Talento+Poison",
    description:
      "A 90-minute interactive conversation with Precious Evans on how many students have lost awareness of their identity and dreams, settling for lives they did not consciously choose.",
  },
  {
    title: "Who Am I?",
    type: "Past",
    date: "April 19th, 2026",
    location: "Virtual Event",
    image: "/images/events/e3.png",
    recordingUrl: "https://www.youtube.com/results?search_query=Talento+Who+Am+I",
    description:
      "A clarity event hosted by Ifeanyichukwu, Ourtalento UNILAG Community Manager. This was the first series of Birth Pangs and served as a clarity session for the community managers in the University of Lagos, helping them better understand who they are and their identity.",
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
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [recordingModalOpen, setRecordingModalOpen] = useState(false);
  const hasOpenRegistration = EVENTS.some((event) => event.registration);

  // Shareable link: any page with this section plus ?register=event opens the
  // registration form for the current event (e.g. ourtalento.com/?register=event).
  useEffect(() => {
    if (!hasOpenRegistration) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("register") !== "event") return;
    document.getElementById("events")?.scrollIntoView({ block: "start" });
    const timer = window.setTimeout(() => setRegistrationOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, [hasOpenRegistration]);

  function closeRegistration() {
    setRegistrationOpen(false);
    const url = new URL(window.location.href);
    if (url.searchParams.has("register")) {
      url.searchParams.delete("register");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }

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
    <section id="events" className="scroll-mt-24">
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
              What's coming next? See upcoming sessions and past experiences from the Ourtalento community.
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
                  <article className="flex h-full flex-col overflow-hidden rounded-[1.5rem] border-2 border-primary bg-white-soft/90 sm:rounded-[2rem]">
                    <div className="h-40 overflow-hidden rounded-t-[1.35rem] border-b-2 border-primary bg-[#efe4d7] sm:h-64 sm:rounded-t-[1.85rem]">
                      <img
                        src={event.image}
                        alt={event.title}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex flex-1 flex-col p-4 sm:p-8">
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          className={[
                            "inline-flex rounded-full px-3 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.18em] sm:px-4 sm:py-2 sm:text-xs",
                            event.type === "Past"
                              ? "bg-block-orange text-white"
                              : event.type === "Ongoing"
                                ? "bg-primary text-white"
                                : "bg-block-green text-white",
                          ].join(" ")}
                        >
                          {event.type}
                        </span>
                        <p className="text-xs font-semibold text-neutral">
                          {event.date}
                        </p>
                      </div>

                      <h3 className="mt-4 text-lg text-primary md:text-xl">
                        {event.title}
                      </h3>

                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-[rgba(37,37,37,0.5)]">
                        {event.location}
                      </p>

                      <p className="mt-3 overflow-hidden text-xs leading-relaxed text-[rgba(37,37,37,0.72)] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4] sm:mt-5 sm:text-sm sm:[display:block]">
                        {event.description}
                      </p>

                      <div className="mt-auto pt-4 sm:pt-6">
                        {event.registration ? (
                          <button type="button" onClick={() => setRegistrationOpen(true)} className="inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold text-white">Register for Workshop</button>
                        ) : event.detailsUrl ? (
                          <Link
                            href={event.detailsUrl}
                            className="inline-flex w-fit items-center justify-center rounded-full border-2 border-primary px-5 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white sm:px-6 sm:py-3"
                          >
                            {event.ctaLabel ?? "View Event Details"}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setRecordingModalOpen(true)}
                            className="inline-flex w-fit items-center justify-center rounded-full border-2 border-primary px-5 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary hover:text-white sm:px-6 sm:py-3"
                          >
                            Access Recording
                          </button>
                        )}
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

      <AccountabilityRegistrationModal open={registrationOpen} onClose={closeRegistration} />

      <Dialog
        open={recordingModalOpen}
        onClose={() => setRecordingModalOpen(false)}
        className="relative z-[100]"
      >
        <div className="fixed inset-0 bg-black/40" aria-hidden="true" />
        <div className="fixed inset-0 grid place-items-center px-4">
          <DialogPanel className="w-full max-w-md rounded-[24px] bg-white-soft p-7 shadow-xl">
            <DialogTitle className="text-2xl font-bold text-primary">
              Recording coming soon
            </DialogTitle>
            <p className="mt-3 text-sm leading-relaxed text-neutral">
              This event recording will be uploaded soon. Please check back later.
            </p>
            <button
              type="button"
              onClick={() => setRecordingModalOpen(false)}
              className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 font-semibold text-white"
            >
              Close
            </button>
          </DialogPanel>
        </div>
      </Dialog>
    </section>
  );
}
