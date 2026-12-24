"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Loader2, Lock, MessageCircle, BadgePercent } from "lucide-react";
import {
  BRAND_BUILD_INSTALMENTS,
  formatOfferMoney,
  getBrandBuildInstalment,
  getOfferPrice,
  type OfferCurrency,
} from "../../lib/offers";

type Quote = {
  offer: "audit" | "brand_build" | "growth_circle";
  plan: "full" | "instalments";
  currency: OfferCurrency;
  instalmentNumber: number;
  listPrice: number;
  credit: number;
  amount: number;
  totalPrice: number;
  creditDeadline: string | null;
};

const PLAN_LABELS = {
  full: { name: "One-time payment", note: "Pay once, all done" },
  instalments: { name: `${BRAND_BUILD_INSTALMENTS} instalments`, note: "The second before week 4" },
};

export default function CheckoutPanel({
  offer,
  initialPlan,
  currency: buyerCurrency = "NGN",
}: {
  offer: "audit" | "brand_build" | "growth_circle";
  initialPlan: "full" | "instalments";
  /** From the buyer's country. The quote has the final say (an audit credit keeps its own currency). */
  currency?: OfferCurrency;
}) {
  const [plan, setPlan] = useState(initialPlan);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [blocked, setBlocked] = useState("");
  const [error, setError] = useState("");
  const [paying, setPaying] = useState<"paystack" | "manual" | null>(null);
  const [manualUrl, setManualUrl] = useState("");

  const loadQuote = useCallback(async (nextPlan: string) => {
    const response = await fetch(`/api/offers/quote?offer=${offer}&plan=${nextPlan}`, { cache: "no-store" });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success) {
      return { blocked: result?.message ?? "Couldn't load your price. Refresh to try again." };
    }
    return { quote: result.data as Quote };
  }, [offer]);

  useEffect(() => {
    let active = true;
    loadQuote(plan).then((result) => {
      if (!active) return;
      setQuote(result.quote ?? null);
      setBlocked(result.blocked ?? "");
    });
    return () => {
      active = false;
    };
  }, [plan, loadQuote]);

  async function pay(method: "paystack" | "manual") {
    setError("");
    setPaying(method);
    try {
      const response = await fetch("/api/offers/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offer, plan, method }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message ?? "Couldn't start payment. Try again.");
      }
      if (result.data.method === "manual") {
        setManualUrl(result.data.whatsappUrl);
        setPaying(null);
        return;
      }
      window.location.assign(result.data.authorizationUrl);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't start payment. Try again.");
      setPaying(null);
    }
  }

  if (manualUrl) {
    return (
      <div className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-gold/10 text-gold ring-1 ring-gold/20">
          <MessageCircle className="size-6" />
        </span>
        <h2 className="mt-6 text-3xl font-semibold text-bone">Finish on WhatsApp.</h2>
        <p className="mt-3 text-ash">
          Send us the message we&apos;ve prepared and we&apos;ll reply with our account details. Once your
          transfer is confirmed, your programme unlocks and your booking link arrives by email.
        </p>
        <a
          href={manualUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright"
        >
          Continue on WhatsApp <ArrowUpRight className="size-4" />
        </a>
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="rounded-[2rem] bg-ink-900 p-8 ring-1 ring-white/10 sm:p-10">
        <p className="text-lg text-bone">{blocked}</p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright"
        >
          Go to my programme <ArrowUpRight className="size-4" />
        </Link>
      </div>
    );
  }

  const currency = quote?.currency ?? buyerCurrency;
  const money = (amount: number) => formatOfferMoney(amount, currency);
  const isLaterInstalment = (quote?.instalmentNumber ?? 1) > 1;
  const showPlans = offer === "brand_build" && !isLaterInstalment;
  // Instalments split the total evenly, so the count follows from the two.
  const instalmentCount =
    quote && quote.plan === "instalments" && quote.listPrice ? Math.round(quote.totalPrice / quote.listPrice) : BRAND_BUILD_INSTALMENTS;

  return (
    <div className="rounded-[2rem] bg-ink-900 p-6 ring-1 ring-white/10 sm:p-10">
      {showPlans ? (
        <fieldset>
          <legend className="text-sm text-ash">How would you like to pay?</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(["full", "instalments"] as const).map((option) => (
              <label
                key={option}
                className={`cursor-pointer rounded-2xl p-5 ring-1 transition ${
                  plan === option ? "bg-gold/10 ring-gold/70" : "bg-ink-950 ring-white/10 hover:ring-white/25"
                }`}
              >
                <input
                  type="radio"
                  name="plan"
                  value={option}
                  checked={plan === option}
                  onChange={() => setPlan(option)}
                  className="sr-only"
                />
                <span className="block text-sm text-ash">{PLAN_LABELS[option].name}</span>
                <span className="mt-1 block font-display text-2xl text-bone">
                  {option === "full"
                    ? money(getOfferPrice("brand_build", currency))
                    : `${money(getBrandBuildInstalment(currency))} now`}
                </span>
                <span className="mt-1 block text-xs text-smoke">{PLAN_LABELS[option].note}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <dl className={`space-y-4 ${showPlans ? "mt-8 border-t border-white/10 pt-8" : ""}`}>
        <Row
          label={
            isLaterInstalment
              ? `Brand Build, instalment ${quote?.instalmentNumber} of ${instalmentCount}`
              : offer === "brand_build" && plan === "instalments"
                ? `Brand Build, instalment 1 of ${instalmentCount}`
                : offer === "brand_build"
                  ? "Brand Build"
                  : offer === "growth_circle"
                    ? "Growth Circle, 1 month"
                    : "Brand Sprint"
          }
          value={quote ? money(quote.listPrice) : "…"}
        />
        {quote && quote.credit > 0 ? (
          <Row
            label={
              <span className="inline-flex items-center gap-2 text-gold">
                <BadgePercent className="size-4" /> Brand Sprint discount
              </span>
            }
            value={<span className="text-gold">−{money(quote.credit)}</span>}
          />
        ) : null}
        <div className="flex items-baseline justify-between border-t border-white/10 pt-5">
          <dt className="text-bone">Due today</dt>
          <dd className="font-display text-4xl font-semibold text-bone">
            {quote ? money(quote.amount) : <Loader2 className="size-6 animate-spin text-ash" />}
          </dd>
        </div>
      </dl>

      {quote && offer === "brand_build" && plan === "instalments" && !isLaterInstalment ? (
        <p className="mt-4 text-sm text-ash">
          {instalmentCount === 2
            ? `Then ${money(quote.listPrice)} before week 4 of your Brand Build.`
            : `Then ${money(quote.listPrice)} a month for the next ${instalmentCount - 1} months.`}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-5 text-sm text-red-400">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => pay("paystack")}
        disabled={!quote || paying !== null}
        className="group mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-70"
      >
        {paying === "paystack" ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
        {paying === "paystack" ? "Opening Paystack…" : quote ? `Pay ${money(quote.amount)}` : "Loading…"}
      </button>
      {offer === "brand_build" && currency === "NGN" ? (
        <button
          type="button"
          onClick={() => pay("manual")}
          disabled={!quote || paying !== null}
          className="mt-3 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-7 font-medium text-bone ring-1 ring-white/15 transition hover:bg-white/5 disabled:opacity-70"
        >
          {paying === "manual" ? <Loader2 className="size-5 animate-spin" /> : <MessageCircle className="size-4" />}
          Pay manually
        </button>
      ) : null}
      <p className="mt-4 text-center text-xs text-smoke">
        {offer === "growth_circle"
          ? `Secure payment${currency === "USD" ? " in US dollars" : ""} by Paystack. Your access starts straight away.`
          : `Secure payment${currency === "USD" ? " in US dollars" : ""} by Paystack. You'll book your session right after.`}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6">
      <dt className="text-ash">{label}</dt>
      <dd className="text-bone">{value}</dd>
    </div>
  );
}
