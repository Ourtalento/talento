import type { Metadata } from "next";
import { redirect } from "next/navigation";
import OfferSignupForm from "../../../components/brand/OfferSignupForm";
import OfferSummary from "../../../components/brand/OfferSummary";
import { Accent, Container, Eyebrow } from "../../../components/brand/primitives";
import { isEngagementOffer, isEngagementPlan } from "../../../lib/consulting";
import { getCountries } from "../../../lib/geo";
import { getOffer } from "../../../lib/offers";
import { getSession } from "../../../lib/session";

export const metadata: Metadata = {
  title: "Get started",
  robots: { index: false },
};

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; plan?: string }>;
}) {
  const params = await searchParams;
  const offer = isEngagementOffer(params.offer) ? params.offer : "audit";
  const plan = offer === "brand_build" && isEngagementPlan(params.plan) ? params.plan : "full";

  // Already signed in: go straight to checkout.
  const session = await getSession();
  if (session?.role === "student") redirect(`/checkout?offer=${offer}&plan=${plan}`);

  const details = getOffer(offer);
  const countries = getCountries().sort((a, b) =>
    a.isoCode === "NG" ? -1 : b.isoCode === "NG" ? 1 : a.name.localeCompare(b.name)
  );

  return (
    <section className="relative overflow-hidden pb-24 pt-36 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative">
        <Eyebrow>Step 1 of 3 · Create your account</Eyebrow>
        <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          Your greatness starts <Accent>here.</Accent>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ash">
          Create your account, verify your email, then pay securely and book your session
          with Precious.
        </p>

        <div className="mt-14 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
          <OfferSignupForm
            offer={offer}
            plan={plan}
            countries={countries}
            submitLabel="Create account and continue"
          />
          <OfferSummary offer={offer}>
            <div className="mt-8 flex items-baseline justify-between border-t border-white/10 pt-6">
              <span className="text-ash">Price</span>
              <span className="font-display text-3xl text-bone">
                {details.priceLabel}
                <span className="ml-2 text-sm text-ash">{details.priceNote}</span>
              </span>
            </div>
          </OfferSummary>
        </div>
      </Container>
    </section>
  );
}
