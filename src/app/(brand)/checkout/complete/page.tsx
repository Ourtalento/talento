import type { Metadata } from "next";
import PaymentComplete from "../../../../components/brand/PaymentComplete";
import { Accent, Container, Eyebrow } from "../../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "Payment complete",
  robots: { index: false },
};

function firstParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export default async function CheckoutCompletePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  // Paystack adds its own `reference` and `trxref` to our return link, which
  // already has `reference`, so the value can arrive twice (as a list).
  const reference = firstParam(params.reference) || firstParam(params.trxref);

  return (
    <section className="relative overflow-hidden pb-16 pt-32 sm:pb-24 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative max-w-4xl">
        <Eyebrow>Payment</Eyebrow>
        <h1 className="mt-6 text-4xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          You&apos;re <Accent>in.</Accent>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ash">
          Here&apos;s what happens next. Your receipt and booking link are in your inbox too.
        </p>
        <div className="mt-12">
          <PaymentComplete reference={reference} token={firstParam(params.token)} />
        </div>
      </Container>
    </section>
  );
}
