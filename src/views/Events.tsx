import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Ticket } from "lucide-react";
import { PERSONAL_BRANDING_WORKSHOP } from "../lib/events/personal-branding-workshop";

export default function Events() {
  const event = PERSONAL_BRANDING_WORKSHOP;

  return (
    <main className="min-h-[70vh] bg-[#f8f0e8] px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-6xl lg:max-w-[75%]">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
          Events
        </p>
        <h1 className="mt-3 text-4xl text-primary sm:text-6xl">
          {event.isCompleted ? "Past experiences." : "Upcoming experiences."}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-8 text-[rgba(37,37,37,0.68)]">
          {event.isCompleted
            ? "Highlights and resources from events we've held."
            : "Practical sessions designed to help you build clarity, capability and visible progress."}
        </p>

        <article className="mt-10 grid overflow-hidden border-2 border-primary bg-white-soft shadow-[10px_10px_0_0_rgba(37,37,37,0.09)] lg:grid-cols-[0.8fr_1.2fr]">
          <img
            src={event.image}
            alt={event.name}
            className="h-full min-h-72 w-full border-b-2 border-primary object-cover lg:border-b-0 lg:border-r-2"
          />
          <div className="p-6 sm:p-8">
            <span className={`inline-flex rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white ${event.isCompleted ? "bg-neutral" : "bg-block-green"}`}>
              {event.isCompleted ? "Completed" : "Upcoming"}
            </span>
            <h2 className="mt-5 text-3xl text-primary sm:text-4xl">
              {event.name}
            </h2>
            <p className="mt-4 text-sm leading-7 text-[rgba(37,37,37,0.7)] sm:text-base">
              {event.description}
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold text-primary">
              <span className="inline-flex items-center gap-2 border border-primary/15 px-3 py-2">
                <CalendarDays className="h-4 w-4" />
                {event.dateLabel}
              </span>
              <span className="inline-flex items-center gap-2 border border-primary/15 px-3 py-2">
                <MapPin className="h-4 w-4" />
                Asaba
              </span>
              <span className="inline-flex items-center gap-2 border border-primary/15 px-3 py-2">
                <Ticket className="h-4 w-4" />
                ₦{event.amount.toLocaleString("en-NG")}
              </span>
            </div>
            <Link
              href={`/events/${event.slug}`}
              className="mt-7 inline-flex items-center gap-3 rounded-full bg-primary px-7 py-3.5 font-semibold text-white transition hover:bg-black"
            >
              {event.isCompleted ? "View Details" : "Buy Ticket"} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </article>
      </div>
    </main>
  );
}
