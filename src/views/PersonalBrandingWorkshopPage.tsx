import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Coffee,
  Hammer,
  MapPin,
  Smartphone,
  SunMedium,
  Ticket,
} from "lucide-react";
import { PERSONAL_BRANDING_WORKSHOP } from "../lib/events/personal-branding-workshop";

export default function PersonalBrandingWorkshopPage() {
  const event = PERSONAL_BRANDING_WORKSHOP;

  return (
    <main className="overflow-hidden">
      <section className="border-b border-primary/10 bg-[#f8f0e8]">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:py-20 lg:max-w-[82%] lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
              {event.isCompleted ? "Workshop completed" : "One-day practical workshop"}
            </p>
            <h1 className="mt-5 max-w-4xl text-[2.6rem] font-extrabold leading-[1.02] text-primary sm:text-6xl lg:text-7xl">
              {event.name}
            </h1>
            <p className="mt-6 max-w-2xl text-base font-medium leading-8 text-[rgba(37,37,37,0.72)] sm:text-lg">
              {event.description}
            </p>

            <div className="mt-7 flex flex-wrap gap-3 text-sm font-semibold text-primary">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white-soft px-4 py-2">
                <CalendarDays className="h-4 w-4" /> {event.dateLabel}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white-soft px-4 py-2">
                <MapPin className="h-4 w-4" /> Asaba, Delta State
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white-soft px-4 py-2">
                <Ticket className="h-4 w-4" /> ₦{event.amount.toLocaleString("en-NG")}
              </span>
            </div>

            {!event.isCompleted && (
              <Link
                href={`/events/${event.slug}/register`}
                className="mt-8 inline-flex items-center gap-3 rounded-full bg-primary px-7 py-4 font-semibold text-white transition hover:bg-black"
              >
                Purchase Ticket
                <ArrowRight className="h-5 w-5" />
              </Link>
            )}
          </div>

          <div className="relative">
            <div className="absolute -inset-5 translate-x-3 translate-y-3 border-2 border-primary/15" />
            <img
              src={event.image}
              alt="The Personal Branding Workshop"
              className="relative w-full border-2 border-primary bg-white-soft object-cover shadow-[12px_12px_0_0_rgba(37,37,37,0.12)]"
            />
          </div>
        </div>
      </section>

      <section className="border-b border-primary/10 bg-white-soft">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20 lg:max-w-[75%]">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
                Workshop format
              </p>
              <h2 className="mt-4 text-4xl text-primary sm:text-5xl">
                A full day built around doing, not just listening.
              </h2>
              <p className="mt-5 max-w-xl text-base leading-8 text-[rgba(37,37,37,0.68)]">
                The day is split into two focused working sessions with a short
                reset in between. Every block is designed to move you from
                learning into immediate practical application.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="border-2 border-primary bg-[#f8f0e8] p-5 shadow-[6px_6px_0_0_rgba(37,37,37,0.07)]">
                <SunMedium className="h-6 w-6 text-block-orange" />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-neutral">
                  Morning session
                </p>
                <p className="mt-2 text-3xl font-extrabold text-primary">
                  3 Hours
                </p>
                <p className="mt-2 text-sm leading-6 text-[rgba(37,37,37,0.68)]">
                  A focused practical block for clarity, positioning and guided
                  brand-building work.
                </p>
              </div>

              <div className="border-2 border-primary bg-white p-5 shadow-[6px_6px_0_0_rgba(37,37,37,0.07)]">
                <Coffee className="h-6 w-6 text-block-green" />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-neutral">
                  Break
                </p>
                <p className="mt-2 text-3xl font-extrabold text-primary">
                  30 Minutes
                </p>
                <p className="mt-2 text-sm leading-6 text-[rgba(37,37,37,0.68)]">
                  Time to reset, connect with other participants and prepare for
                  the second working session.
                </p>
              </div>

              <div className="border-2 border-primary bg-white p-5 shadow-[6px_6px_0_0_rgba(37,37,37,0.07)]">
                <Clock3 className="h-6 w-6 text-primary" />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-neutral">
                  Afternoon session
                </p>
                <p className="mt-2 text-3xl font-extrabold text-primary">
                  3 Hours
                </p>
                <p className="mt-2 text-sm leading-6 text-[rgba(37,37,37,0.68)]">
                  A second intensive block for content, profile improvement and
                  turning the strategy into visible action.
                </p>
              </div>

              <div className="border-2 border-primary bg-primary p-5 text-white shadow-[6px_6px_0_0_rgba(37,37,37,0.07)]">
                <Hammer className="h-6 w-6 text-block-orange" />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-white/65">
                  Throughout the day
                </p>
                <p className="mt-2 text-3xl font-extrabold">
                  Fully Practical
                </p>
                <p className="mt-2 text-sm leading-6 text-white/75">
                  You will work on your own brand during the workshop, create,
                  refine and leave with work you can continue using afterward.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20 lg:max-w-[75%]">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-neutral">
              Core objective
            </p>
            <h2 className="mt-4 text-4xl text-primary sm:text-5xl">
              Turn what you already have into a visible personal brand.
            </h2>
            <p className="mt-5 text-lg leading-8 text-[rgba(37,37,37,0.72)]">
              {event.positioning}
            </p>
            <p className="mt-6 inline-flex border-2 border-primary bg-block-orange px-5 py-3 text-sm font-black tracking-[0.12em] text-white">
              {event.principle}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {event.coreObjectives.map((objective) => (
              <div
                key={objective}
                className="flex gap-4 border-2 border-primary bg-white-soft p-5 shadow-[6px_6px_0_0_rgba(37,37,37,0.07)]"
              >
                <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-block-green" />
                <p className="leading-7 text-[rgba(37,37,37,0.74)]">
                  {objective}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-primary text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20 lg:max-w-[75%]">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#d7cec4]">
                Who it is for
              </p>
              <h2 className="mt-4 text-4xl sm:text-5xl">
                Built for people with something valuable to offer.
              </h2>
            </div>
            <div className="space-y-3">
              {event.audience.map((item) => (
                <div
                  key={item}
                  className="flex gap-3 border border-white/15 bg-white/5 p-4"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-block-orange" />
                  <p className="text-white/80">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 text-center sm:py-20">
        <Smartphone className="mx-auto h-9 w-9 text-primary" />
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.24em] text-neutral">
          Come ready to build
        </p>
        <h2 className="mx-auto mt-4 max-w-3xl text-4xl text-primary sm:text-5xl">
          Bring your smartphone and the profile you want to improve.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-[rgba(37,37,37,0.68)]">
          You will learn a concept, apply it immediately, receive guidance, and
          move to the next step. This is a workshop, not a passive conference.
        </p>
        {!event.isCompleted && (
          <Link
            href={`/events/${event.slug}/register`}
            className="mt-8 inline-flex items-center gap-3 rounded-full bg-primary px-8 py-4 font-semibold text-white transition hover:bg-black"
          >
            Purchase Ticket for ₦{event.amount.toLocaleString("en-NG")}
            <ArrowRight className="h-5 w-5" />
          </Link>
        )}
      </section>
    </main>
  );
}
