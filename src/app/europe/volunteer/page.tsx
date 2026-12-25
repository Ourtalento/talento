import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, MapPin } from "lucide-react";
import BrandLogo from "../../../components/brand/BrandLogo";
import VolunteerForm from "../../../components/brand/europe/VolunteerForm";
import { Accent, ButtonLink, Container } from "../../../components/brand/primitives";
import { DEADLINE_LABEL, isVolunteerCallOpen, VOLUNTEER_ROLES } from "../../../lib/spain/volunteers";

export const metadata: Metadata = {
  title: { absolute: "Volunteer with Ourtalento Spain" },
  description:
    "Ourtalento Spain is recruiting volunteers: a social media & content creator and community volunteers. English-speaking, no or minimal Spanish needed. For people living in Spain.",
};

// The page closes itself after the deadline.
export const dynamic = "force-dynamic";

/** The Ourtalento Spain volunteer call, for people living in Spain. Applications go to support@ourtalento.com. */
export default function SpainVolunteersPage() {
  const open = isVolunteerCallOpen();
  return (
    <div className="brand-grain relative isolate min-h-screen overflow-x-clip bg-ink-950 text-bone">
      <header className="relative z-20">
        <Container className="flex items-center justify-between py-6">
          <Link href="/europe" aria-label="Ourtalento Europe">
            <BrandLogo className="h-8" />
          </Link>
          <ButtonLink href={open ? "#apply" : "/europe"}>{open ? "Apply" : "Ourtalento Europe"}</ButtonLink>
        </Container>
      </header>

      <main>
        <section className="relative overflow-hidden pb-12 pt-14 sm:pb-20 sm:pt-24">
          <div aria-hidden className="brand-grid-bg absolute inset-0" />
          <div aria-hidden className="absolute -top-40 left-1/2 h-[42rem] w-[60rem] -translate-x-1/2 rounded-full bg-gold/20 blur-[140px]" />
          <Container className="relative flex flex-col items-center text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-gold">Ourtalento Spain</p>
            <h1 className="mt-6 max-w-4xl text-[clamp(2.5rem,7vw,5.5rem)] font-semibold leading-[0.95] text-bone">
              We’re recruiting <Accent>volunteers.</Accent>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ash sm:text-xl">
              Join our community team in Spain and help make a difference.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-bone ring-1 ring-white/10">
                <MapPin className="size-4 text-gold" /> Only for people living in Spain
              </span>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-bone ring-1 ring-white/10">
                <CalendarClock className="size-4 text-gold" /> {open ? `Apply by ${DEADLINE_LABEL}` : "Applications have closed"}
              </span>
            </div>
          </Container>
        </section>

        <section className="pb-12 sm:pb-20">
          <Container className="grid gap-4 md:grid-cols-2">
            {VOLUNTEER_ROLES.map((role, index) => (
              <div key={role.id} className="rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10 sm:p-10">
                <span className="inline-grid h-10 min-w-12 place-items-center rounded-xl bg-gold px-3 font-semibold text-on-gold">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="mt-6 text-2xl font-semibold uppercase text-bone sm:text-3xl">{role.title}</h2>
                <ul className="mt-6 space-y-3 text-ash">
                  {role.points.map((point) => (
                    <li key={point} className="flex gap-3">
                      <span className="mt-2 size-2 shrink-0 rounded-full bg-gold" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Container>
        </section>

        <section id="apply" className="scroll-mt-10 pb-24 sm:pb-32">
          <Container className="mx-auto max-w-3xl">
            {open ? (
              <>
                <h2 className="text-center text-3xl font-semibold text-bone sm:text-4xl">
                  Send your <Accent>application.</Accent>
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-center text-ash">
                  Fill in your details and attach your CV by {DEADLINE_LABEL}. We’ll get back to you by email or WhatsApp.
                </p>
                <div className="mt-10">
                  <VolunteerForm />
                </div>
              </>
            ) : (
              <div className="rounded-[2rem] bg-ink-900 p-10 text-center ring-1 ring-white/10">
                <h2 className="text-3xl font-semibold text-bone">Applications have closed.</h2>
                <p className="mx-auto mt-3 max-w-md text-ash">
                  Thank you to everyone who applied. Follow Ourtalento Spain for the next call.
                </p>
              </div>
            )}
          </Container>
        </section>
      </main>

      <footer className="border-t border-white/10 py-10">
        <Container className="flex flex-col gap-4 text-sm text-ash sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Ourtalento</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/europe" className="hover:text-gold">Ourtalento Europe</Link>
            <Link href="/contact" className="hover:text-gold">Contact</Link>
          </div>
        </Container>
      </footer>
    </div>
  );
}
