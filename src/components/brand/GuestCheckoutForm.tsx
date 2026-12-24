"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Loader2, Lock, MessageCircle } from "lucide-react";
import {
  BRAND_BUILD_INSTALMENTS,
  NAIRA,
  formatOfferMoney,
  getBrandBuildInstalment,
  getOfferPrice,
  type OfferCode,
  type OfferCurrency,
} from "../../lib/offers";
import { brandInputClass } from "./primitives";

type Plan = "full" | "instalments";

/**
 * Checkout without an account: name, email and WhatsApp number, then pay.
 * Brand Build can also be paid manually by transfer over WhatsApp.
 */
/**
 * `currency` is the buyer's, worked out on the server from their country:
 * naira, or US dollars in countries that use the dollar (no manual payment).
 */
export default function GuestCheckoutForm({
  offer,
  initialPlan,
  currency = "NGN",
}: {
  offer: OfferCode;
  initialPlan: Plan;
  currency?: OfferCurrency;
}) {
  const [plan, setPlan] = useState<Plan>(offer === "brand_build" ? initialPlan : "full");
  const [busy, setBusy] = useState<"paystack" | "manual" | null>(null);
  const [error, setError] = useState("");
  const [accountExists, setAccountExists] = useState(false);
  const [manual, setManual] = useState<{ whatsappUrl: string; amount: number } | null>(null);

  const money = (amount: number) => formatOfferMoney(amount, currency);
  const instalment = getBrandBuildInstalment(currency);
  const fullPrice = getOfferPrice(offer, currency);
  const amountNow = offer === "brand_build" && plan === "instalments" ? instalment : fullPrice;
  const canPayManually = offer === "brand_build" && currency === "NGN";
  const checkoutPath = `/checkout?offer=${offer}&plan=${plan}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const method = submitter?.value === "manual" ? "manual" : "paystack";
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;

    setError("");
    setAccountExists(false);
    setBusy(method);
    try {
      const response = await fetch("/api/offers/guest-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, offer, plan, method }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        if (result?.details?.code === "account_exists") setAccountExists(true);
        throw new Error(result?.message ?? "Couldn't start your payment. Try again.");
      }
      if (result.data.method === "manual") {
        setManual({ whatsappUrl: result.data.whatsappUrl, amount: result.data.amount });
        setBusy(null);
        return;
      }
      window.location.assign(result.data.authorizationUrl);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't start your payment. Try again.");
      setBusy(null);
    }
  }

  if (manual) {
    return (
      <div className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-gold/10 text-gold ring-1 ring-gold/20">
          <MessageCircle className="size-6" />
        </span>
        <h2 className="mt-6 text-3xl font-semibold text-bone">Finish on WhatsApp.</h2>
        <p className="mt-3 text-ash">
          Send us the message we&apos;ve prepared and we&apos;ll reply with our account details for your{" "}
          {NAIRA.format(manual.amount)} transfer. Once your payment is confirmed, you&apos;ll get your receipt,
          your booking link and a link to set up your dashboard by email.
        </p>
        <a
          href={manual.whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright"
        >
          Continue on WhatsApp <ArrowUpRight className="size-4" />
        </a>
        <button
          type="button"
          onClick={() => setManual(null)}
          className="mt-4 w-full text-center text-sm text-ash hover:text-bone"
        >
          Pay online instead
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name">
          <input name="firstName" required autoComplete="given-name" placeholder="Ada" className={brandInputClass} />
        </Field>
        <Field label="Last name">
          <input name="lastName" required autoComplete="family-name" placeholder="Obi" className={brandInputClass} />
        </Field>
        <Field label="Email" wide>
          <input name="email" type="email" required autoComplete="email" placeholder="ada@example.com" className={brandInputClass} />
        </Field>
        <Field label="WhatsApp number" wide>
          <input name="phone" type="tel" required autoComplete="tel" placeholder="+234 801 234 5678" className={brandInputClass} />
        </Field>
      </div>

      {offer === "brand_build" ? (
        <fieldset className="mt-8 border-t border-white/10 pt-8">
          <legend className="text-sm text-ash">How would you like to pay?</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(
              [
                { value: "full", name: "One-time payment", price: money(fullPrice), note: "Pay once, all done" },
                {
                  value: "instalments",
                  name: `${BRAND_BUILD_INSTALMENTS} instalments`,
                  price: `${money(instalment)} now`,
                  note: `Then ${money(instalment)} before week 4 (${money(instalment * BRAND_BUILD_INSTALMENTS)} in total)`,
                },
              ] as const
            ).map((option) => (
              <label
                key={option.value}
                className={`cursor-pointer rounded-2xl p-5 ring-1 transition ${
                  plan === option.value ? "bg-gold/10 ring-gold/70" : "bg-ink-950 ring-white/10 hover:ring-white/25"
                }`}
              >
                <input
                  type="radio"
                  name="plan"
                  value={option.value}
                  checked={plan === option.value}
                  onChange={() => setPlan(option.value)}
                  className="sr-only"
                />
                <span className="block text-sm text-ash">{option.name}</span>
                <span className="mt-1 block font-display text-2xl text-bone">{option.price}</span>
                <span className="mt-1 block text-xs text-smoke">{option.note}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {error ? (
        <div role="alert" className="mt-6 text-sm text-red-400">
          {error}{" "}
          {accountExists ? (
            <Link href={`/login?next=${encodeURIComponent(checkoutPath)}`} className="font-medium text-gold hover:underline">
              Log in
            </Link>
          ) : null}
        </div>
      ) : null}

      <button
        type="submit"
        name="method"
        value="paystack"
        disabled={busy !== null}
        className="group mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-70"
      >
        {busy === "paystack" ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
        {busy === "paystack" ? "Opening Paystack…" : `Pay ${money(amountNow)}`}
      </button>

      {canPayManually ? (
        <button
          type="submit"
          name="method"
          value="manual"
          disabled={busy !== null}
          className="mt-3 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-7 font-medium text-bone ring-1 ring-white/15 transition hover:bg-white/5 disabled:opacity-70"
        >
          {busy === "manual" ? <Loader2 className="size-5 animate-spin" /> : <MessageCircle className="size-4" />}
          Pay manually
        </button>
      ) : null}

      <p className="mt-5 text-center text-xs text-smoke">
        {canPayManually
          ? "Pay online with Paystack, or manually by bank transfer through WhatsApp. "
          : currency === "USD"
            ? "Secure payment in US dollars by Paystack. "
            : "Secure payment by Paystack. "}
        No account needed: we&apos;ll email you a link to set up your dashboard.
      </p>
      <p className="mt-4 text-center text-sm text-ash">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(checkoutPath)}`} className="text-gold hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-2 block text-sm text-ash">{label}</span>
      {children}
    </label>
  );
}
