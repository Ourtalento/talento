import type { Metadata } from "next";
import GuestCheckoutForm from "../../../../components/brand/GuestCheckoutForm";
import { Accent, ButtonLink, Container, Eyebrow } from "../../../../components/brand/primitives";
import {
  SPRINT_COHORT,
  SPRINT_WEEKS,
  getOffer,
  getOfferPriceLabel,
  isSprintCohortOpen,
} from "../../../../lib/offers";
import { getBuyerCurrencyForPage } from "../../../../lib/offer-currency";
import { getSession } from "../../../../lib/session";

export const metadata: Metadata = {
  title: `Brand Sprint Cohort ${SPRINT_COHORT.number}: Register`,
  description: `Register for Brand Sprint Cohort ${SPRINT_COHORT.number}. Four weeks to build a clearer, stronger brand, starting ${SPRINT_COHORT.startsLabel}. Registration closes ${SPRINT_COHORT.closesLabel}.`,
  alternates: { canonical: SPRINT_COHORT.href },
};

/** Registration for the open Brand Sprint cohort: its dates, then the same checkout as /start. */
export default async function SprintCohortPage() {
  const open = isSprintCohortOpen();
  const offer = getOffer("audit");
  const session = await getSession();
  const signedIn = session?.role === "student";
  const currency = await getBuyerCurrencyForPage();
  const price = getOfferPriceLabel("audit", currency);

  const details = [
    { label: "Starts", value: SPRINT_COHORT.startsLabel },
    { label: "Registration closes", value: `End of ${SPRINT_COHORT.closesLabel}` },
    { label: "Length", value: `${SPRINT_WEEKS} weeks, in a group cohort` },
    { label: "Price", value: `${price.label} · ${price.note}` },
  ];

  return (
    <section className="relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative">
        <Eyebrow>
          {offer.name} · Cohort {SPRINT_COHORT.number}
        </Eyebrow>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          {open ? (
            <>
              Register for <Accent>Cohort {SPRINT_COHORT.number}.</Accent>
            </>
          ) : (
            <>
              Cohort {SPRINT_COHORT.number} registration has <Accent>closed.</Accent>
            </>
          )}
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ash">
          {open
            ? `${offer.tagline} Pay to take your place. Your receipt and a link to set up your dashboard arrive by email, and we send your joining details by email and WhatsApp before the cohort starts.`
            : "You can still join the Brand Sprint. Pay now and we'll add you to the next cohort and send your start date by email and WhatsApp."}
        </p>

        <dl className="mt-10 grid max-w-3xl gap-px overflow-hidden rounded-3xl bg-white/10 sm:grid-cols-2">
          {details.map((item) => (
            <div key={item.label} className="bg-ink-900 p-6">
              <dt className="text-sm text-ash">{item.label}</dt>
              <dd className="mt-1 text-lg text-bone">{item.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 sm:mt-14">
          {!open ? (
            <ButtonLink href={offer.cta.href} size="lg">
              {offer.cta.label}
            </ButtonLink>
          ) : signedIn ? (
            <ButtonLink href="/checkout?offer=audit&plan=full" size="lg">
              Register and pay
            </ButtonLink>
          ) : (
            <div className="max-w-2xl">
              <GuestCheckoutForm offer="audit" initialPlan="full" currency={currency} />
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
