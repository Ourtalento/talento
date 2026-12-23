import { ArrowUpRight, Building2, UsersRound } from "lucide-react";
import { Accent, ButtonLink, Container, Eyebrow } from "../primitives";
import { Reveal } from "../motion";

export const SPAIN_COMMUNITY_URL = "https://wa.link/zrbs5d";

const COMMUNITIES = [
  {
    name: "Open Community",
    place: "Everyone in the Ourtalento app is in it, free. Say hello and meet people growing like you.",
    href: "/app",
    image: null,
  },
  {
    name: "Spain Community",
    place: "Students and young professionals in Spain and Europe.",
    href: SPAIN_COMMUNITY_URL,
    image: "/images/community/EUROPE.png",
  },
];

export default function Ecosystem() {
  return (
    <section className="py-16 sm:py-36">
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
            <p className="mt-3 text-ash">Open communities to start growing with us, free.</p>
            <ul className="mt-8 divide-y divide-white/10">
              {COMMUNITIES.map((community) => (
                <li key={community.name}>
                  <a
                    href={community.href}
                    target={community.href.startsWith("/") ? undefined : "_blank"}
                    rel={community.href.startsWith("/") ? undefined : "noreferrer"}
                    className="group flex items-center gap-4 py-4"
                  >
                    {community.image ? (
                      <img src={community.image} alt="" className="size-12 rounded-xl object-cover ring-1 ring-white/10" />
                    ) : (
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/20">
                        <UsersRound className="size-5" />
                      </span>
                    )}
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
