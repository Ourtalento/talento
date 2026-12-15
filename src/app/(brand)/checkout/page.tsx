import type { Metadata } from "next";
import CheckoutPanel from "../../../components/brand/CheckoutPanel";
import OfferSummary from "../../../components/brand/OfferSummary";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";
import { isCheckoutOffer, isEngagementPlan } from "../../../lib/consulting";
import { getOffer } from "../../../lib/offers";
import { getBuyerCurrencyForPage } from "../../../lib/offer-currency";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false },
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; plan?: string }>;
}) {
  const params = await searchParams;
  const offer = isCheckoutOffer(params.offer) ? params.offer : "audit";
  const plan = offer === "brand_build" && isEngagementPlan(params.plan) ? params.plan : "full";
  const currency = await getBuyerCurrencyForPage();

  return (
    <section className="relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative">
        <Eyebrow>{getOffer(offer).name} · Payment</Eyebrow>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          {offer === "growth_circle" ? (
            <>
              One step from <Accent>your people.</Accent>
            </>
          ) : (
            <>
              One step from <Accent>clarity.</Accent>
            </>
          )}
        </h1>

        <div className="mt-10 grid sm:mt-14 items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
          <CheckoutPanel offer={offer} initialPlan={plan} currency={currency} />
          <OfferSummary offer={offer} />
        </div>
      </Container>
    </section>
  );
}
