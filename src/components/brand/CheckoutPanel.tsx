"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Loader2, Lock, Sparkles } from "lucide-react";
import { NAIRA } from "../../lib/offers";

type Quote = {
  offer: "audit" | "brand_build" | "growth_circle";
  plan: "full" | "instalments";
  instalmentNumber: number;
  listPrice: number;
  credit: number;
  amount: number;
  totalPrice: number;
  creditDeadline: string | null;
};

const PLAN_LABELS = {
  full: { name: "Pay in full", note: "One payment" },
  instalments: { name: "Two instalments", note: "Second due before week 4" },
};

export default function CheckoutPanel({
  offer,
  initialPlan,
}: {
  offer: "audit" | "brand_build" | "growth_circle";
  initialPlan: "full" | "instalments";
}) {
  const [plan, setPlan] = useState(initialPlan);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [blocked, setBlocked] = useState("");
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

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

  async function pay() {
    setError("");
    setPaying(true);
    try {
      const response = await fetch("/api/offers/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offer, plan }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message ?? "Couldn't start payment. Try again.");
      }
      window.location.assign(result.data.authorizationUrl);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't start payment. Try again.");
      setPaying(false);
    }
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

  const isSecondInstalment = quote?.instalmentNumber === 2;
  const showPlans = offer === "brand_build" && !isSecondInstalment;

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
                <span className="block font-display text-lg text-bone">{PLAN_LABELS[option].name}</span>
                <span className="block text-sm text-ash">{PLAN_LABELS[option].note}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <dl className={`space-y-4 ${showPlans ? "mt-8 border-t border-white/10 pt-8" : ""}`}>
        <Row
          label={
            isSecondInstalment
              ? "Brand Build, instalment 2 of 2"
              : offer === "brand_build" && plan === "instalments"
                ? "Brand Build, instalment 1 of 2"
                : offer === "brand_build"
                  ? "Brand Build Programme"
                  : offer === "growth_circle"
                    ? "Growth Circle, 1 month"
                    : "Brand Clarity Audit"
          }
          value={quote ? NAIRA.format(quote.listPrice) : "…"}
        />
        {quote && quote.credit > 0 ? (
          <Row
            label={
              <span className="inline-flex items-center gap-2 text-gold">
                <Sparkles className="size-4" /> Audit credit
              </span>
            }
            value={<span className="text-gold">−{NAIRA.format(quote.credit)}</span>}
          />
        ) : null}
        <div className="flex items-baseline justify-between border-t border-white/10 pt-5">
          <dt className="text-bone">Due today</dt>
          <dd className="font-display text-4xl font-semibold text-bone">
            {quote ? NAIRA.format(quote.amount) : <Loader2 className="size-6 animate-spin text-ash" />}
          </dd>
        </div>
      </dl>

      {quote && offer === "brand_build" && plan === "instalments" && !isSecondInstalment ? (
        <p className="mt-4 text-sm text-ash">
          Then {NAIRA.format(quote.totalPrice / 2)} before week 4.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mt-5 text-sm text-red-400">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={pay}
        disabled={!quote || paying}
        className="group mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-gold px-7 font-medium text-on-gold transition-colors hover:bg-gold-bright disabled:opacity-70"
      >
        {paying ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
        {paying ? "Opening Paystack…" : quote ? `Pay ${NAIRA.format(quote.amount)}` : "Loading…"}
      </button>
      <p className="mt-4 text-center text-xs text-smoke">
        {offer === "growth_circle"
          ? "Secure payment by Paystack. Your access starts straight away."
          : "Secure payment by Paystack. You'll book your session right after."}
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
