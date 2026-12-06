import { Check } from "lucide-react";
import { getOffer, type OfferCode } from "../../lib/offers";

/** Compact "what you're buying" card for signup and checkout. */
export default function OfferSummary({ offer, children }: { offer: OfferCode; children?: React.ReactNode }) {
  const details = getOffer(offer);
  return (
    <div className="rounded-[2rem] bg-gradient-to-b from-gold/[0.10] to-ink-900 p-8 ring-1 ring-gold/30">
      <p className="text-xs uppercase tracking-[0.2em] text-gold">{details.stage}</p>
      <h2 className="mt-4 text-3xl font-semibold text-bone">{details.name}</h2>
      <p className="mt-2 font-serif-accent text-xl italic text-gold">{details.tagline}</p>
      <ul className="mt-8 space-y-3 border-t border-white/10 pt-8">
        {details.includes.map((item) => (
          <li key={item} className="flex gap-3 text-sm text-bone/85">
            <Check className="mt-0.5 size-4 shrink-0 text-gold" />
            {item}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
