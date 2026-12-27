import Link from "next/link";
import { Check } from "lucide-react";
import { Accent } from "../brand/primitives";
import { DashboardHeading } from "../portal/DashboardHeading";
import { getOffer } from "../../lib/offers";
import DollarPrice from "../brand/DollarPrice";

export function CircleTabs({ base, active }: { base: string; active: "feed" | "sessions" | "membership" }) {
  const tabs = [
    { key: "feed", label: "Feed", href: base },
    { key: "sessions", label: "Live sessions", href: `${base}/sessions` },
    ...(base.startsWith("/dashboard") ? [{ key: "membership", label: "Membership", href: `${base}/membership` }] : []),
  ];
  return (
    <nav aria-label="Growth Circle" className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={active === tab.key ? "page" : undefined}
          className={`rounded-full px-4 py-2 text-sm ring-1 transition ${
            active === tab.key ? "bg-gold text-on-gold ring-gold" : "text-ash ring-white/10 hover:text-bone hover:ring-white/25"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function CircleHeading({ description }: { description?: string }) {
  return (
    <DashboardHeading
      eyebrow="Growth Circle"
      title={
        <>
          Where greatness <Accent>stays locked.</Accent>
        </>
      }
      description={description ?? "Wins, questions, opportunities and live sessions with people who are building too."}
    />
  );
}

/** Shown when someone without access opens the Circle. */
export function JoinCircle({ inBrandBuild = false }: { inBrandBuild?: boolean }) {
  const offer = getOffer("growth_circle");
  return (
    <div className="space-y-8">
      <CircleHeading description="The room that keeps you growing after the programme ends." />
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-gold/[0.12] to-ink-900 p-8 ring-1 ring-gold/40 sm:p-12">
        <div aria-hidden className="absolute -right-20 -top-20 size-72 rounded-full bg-gold/20 blur-[100px]" />
        <div className="relative grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="text-3xl font-semibold text-bone sm:text-4xl">Join the Growth Circle</h2>
            <p className="mt-3 text-lg text-ash">{offer.summary}</p>
            <ul className="mt-8 space-y-3">
              {offer.includes.map((item) => (
                <li key={item} className="flex gap-3 text-bone/90">
                  <Check className="mt-1 size-4 shrink-0 text-gold" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="self-end rounded-[1.5rem] bg-ink-950/70 p-6 ring-1 ring-white/10 backdrop-blur">
            <p className="font-display text-5xl font-semibold text-bone">{offer.priceLabel}</p>
            <p className="mt-1 text-ash">{offer.priceNote}</p>
            <DollarPrice className="mt-2 block font-display text-2xl font-semibold text-gold">
              {offer.usdPriceLabel} <span className="font-sans text-sm font-normal text-ash">{offer.usdPriceNote}</span>
            </DollarPrice>
            <Link
              href="/checkout?offer=growth_circle"
              className="mt-6 flex h-12 items-center justify-center rounded-full bg-gold font-medium text-on-gold hover:bg-gold-bright"
            >
              Join for {offer.priceLabel}
            </Link>
            <p className="mt-4 text-center text-xs text-smoke">
              {inBrandBuild
                ? "Brand Build clients get 3 months free after the programme."
                : "Or get 3 months free with Brand Build."}
            </p>
            <p className="mt-3 text-center text-xs text-ash">
              Using the Ourtalento app? Pay here with the same account and the app unlocks straight away.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
