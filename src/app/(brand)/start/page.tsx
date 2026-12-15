import type { Metadata } from "next";
import { redirect } from "next/navigation";
import GuestCheckoutForm from "../../../components/brand/GuestCheckoutForm";
import OfferSummary from "../../../components/brand/OfferSummary";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";
import { isCheckoutOffer, isEngagementPlan } from "../../../lib/consulting";
import { getOffer, getOfferPriceLabel } from "../../../lib/offers";
import { getBuyerCurrencyForPage } from "../../../lib/offer-currency";
import { getSession } from "../../../lib/session";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; plan?: string }>;
}) {
  const params = await searchParams;
  const offer = isCheckoutOffer(params.offer) ? params.offer : "audit";
  const plan = offer === "brand_build" && isEngagementPlan(params.plan) ? params.plan : "full";

  // Already signed in: go straight to checkout.
  const session = await getSession();
  if (session?.role === "student") redirect(`/checkout?offer=${offer}&plan=${plan}`);

  const details = getOffer(offer);
  const currency = await getBuyerCurrencyForPage();
  const price = getOfferPriceLabel(offer, currency);

  return (
    <section className="relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative">
        <Eyebrow>{details.name} · Checkout</Eyebrow>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          Your greatness starts <Accent>here.</Accent>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ash">
          {offer === "growth_circle"
            ? "No account needed. Share your details and pay securely. We'll email your receipt and a link to set up your dashboard, where the Circle lives."
            : "No account needed. Share your details and pay securely. Your receipt, your booking link and a link to set up your dashboard arrive by email."}
        </p>

        <div className="mt-10 grid items-start gap-6 sm:mt-14 lg:grid-cols-[1.4fr_1fr]">
          <GuestCheckoutForm offer={offer} initialPlan={plan} currency={currency} />
          <OfferSummary offer={offer}>
            <div className="mt-8 flex items-baseline justify-between border-t border-white/10 pt-6">
              <span className="text-ash">Price</span>
              <span className="font-display text-3xl text-bone">
                {price.label}
                <span className="ml-2 text-sm text-ash">{price.note}</span>
              </span>
            </div>
          </OfferSummary>
        </div>
      </Container>
    </section>
  );
}
