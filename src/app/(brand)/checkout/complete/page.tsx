import type { Metadata } from "next";
import PaymentComplete from "../../../../components/brand/PaymentComplete";
import { Accent, Container, Eyebrow } from "../../../../components/brand/primitives";

export const metadata: Metadata = {
  title: "Payment complete",
  robots: { index: false },
};

export default async function CheckoutCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const params = await searchParams;
  const reference = params.reference ?? params.trxref ?? "";

  return (
    <section className="relative overflow-hidden pb-24 pt-36 sm:pt-44">
      <div aria-hidden className="absolute -top-48 left-1/3 h-[32rem] w-[48rem] -translate-x-1/2 rounded-full bg-gold/15 blur-[140px]" />
      <Container className="relative max-w-4xl">
        <Eyebrow>Step 3 of 3 · Book your session</Eyebrow>
        <h1 className="mt-6 text-5xl font-semibold leading-[0.95] text-bone sm:text-6xl">
          You&apos;re <Accent>in.</Accent>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ash">
          Pick a time that works for you. Your booking will show here and on your programme
          page.
        </p>
        <div className="mt-12">
          <PaymentComplete reference={reference} />
        </div>
      </Container>
    </section>
  );
}
