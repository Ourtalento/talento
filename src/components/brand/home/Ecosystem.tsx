import { ArrowUpRight, Building2 } from "lucide-react";
import { Accent, ButtonLink, Container, Eyebrow } from "../primitives";
import { Reveal } from "../motion";

const COMMUNITIES = [
  { name: "UNILAG", place: "University of Lagos", href: "https://wa.link/qw19vz", image: "/images/community/UNILAG.png" },
  { name: "DELSU", place: "Delta State University", href: "https://wa.link/971zre", image: "/images/community/DELSU.png" },
  { name: "RSU", place: "Rivers State University", href: "https://wa.link/i9yw1z", image: "/images/community/RSU.png" },
  { name: "Europe", place: "Students and young professionals", href: "https://wa.link/zrbs5d", image: "/images/community/EUROPE.png" },
];

export default function Ecosystem() {
  return (
    <section className="py-28 sm:py-36">
      <Container className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Reveal className="h-full">
          <div className="relative flex h-full flex-col overflow-hidden rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10 sm:p-12">
            <div aria-hidden className="absolute -right-24 -top-24 size-80 rounded-full bg-gold/15 blur-[100px]" />
            <span className="grid size-14 place-items-center rounded-2xl bg-gold/10 text-gold ring-1 ring-gold/20">
              <Building2 className="size-6" />
            </span>
            <Eyebrow className="mt-10">For institutions</Eyebrow>
            <h2 className="mt-5 text-4xl font-semibold leading-[1.02] text-bone sm:text-5xl">
              Talent to Value <Accent>workshops.</Accent>
            </h2>
            <p className="mt-6 max-w-lg text-lg text-ash">
              For universities, student unions, NGOs and companies who want their people
              to leave clear, visible and ready to create value.
            </p>
            <div className="mt-auto pt-10">
              <ButtonLink href="/workshops">Request a proposal</ButtonLink>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="h-full">
          <div className="h-full rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10 sm:p-12">
            <Eyebrow>Free communities</Eyebrow>
            <h3 className="mt-5 text-3xl font-semibold text-bone">Find your people.</h3>
            <p className="mt-3 text-ash">Campus and regional communities, open to everyone.</p>
            <ul className="mt-8 divide-y divide-white/10">
              {COMMUNITIES.map((community) => (
                <li key={community.name}>
                  <a
                    href={community.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-4 py-4"
                  >
                    <img src={community.image} alt="" className="size-12 rounded-xl object-cover ring-1 ring-white/10" />
                    <span className="flex-1">
                      <span className="block font-display text-lg text-bone">{community.name}</span>
                      <span className="block text-sm text-ash">{community.place}</span>
                    </span>
                    <ArrowUpRight className="size-5 text-smoke transition-colors group-hover:text-gold" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
