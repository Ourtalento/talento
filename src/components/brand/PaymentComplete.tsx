"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import type { ClientEngagement } from "../../lib/consulting";
import EngagementCard from "./EngagementCard";

type State =
  | { kind: "verifying" }
  | { kind: "paid"; engagement: ClientEngagement }
  | { kind: "circle"; accessEndsAt: string | null }
  | { kind: "error"; message: string };

export default function PaymentComplete({ reference }: { reference: string }) {
  const [state, setState] = useState<State>(
    reference ? { kind: "verifying" } : { kind: "error", message: "We couldn't find a payment reference." }
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!reference) return;
    let active = true;
    fetch("/api/offers/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!active) return;
        if (response.ok && result?.success && result.data.circle) {
          setState({ kind: "circle", accessEndsAt: result.data.circle.accessEndsAt });
        } else if (response.ok && result?.success) {
          setState({ kind: "paid", engagement: result.data.engagement });
        } else {
          setState({
            kind: "error",
            message: result?.message ?? "We couldn't confirm your payment yet.",
          });
        }
      })
      .catch(() => active && setState({ kind: "error", message: "We couldn't confirm your payment yet." }));
    return () => {
      active = false;
    };
  }, [reference, attempt]);

  if (state.kind === "verifying") {
    return (
      <div className="flex items-center gap-4 rounded-[2rem] bg-ink-900 p-10 ring-1 ring-white/10">
        <Loader2 className="size-6 animate-spin text-gold" />
        <p className="text-lg text-bone">Confirming your payment…</p>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="rounded-[2rem] bg-ink-900 p-10 ring-1 ring-white/10">
        <p className="text-lg text-bone">{state.message}</p>
        <p className="mt-2 text-ash">
          If you were charged, your payment will still go through. It can take a minute to show.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {reference ? (
            <button
              type="button"
              onClick={() => {
                setState({ kind: "verifying" });
                setAttempt((value) => value + 1);
              }}
              className="h-12 rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright"
            >
              Check again
            </button>
          ) : null}
          <Link href="/dashboard" className="inline-flex h-12 items-center rounded-full px-6 text-bone ring-1 ring-white/15">
            Go to my programme
          </Link>
        </div>
      </div>
    );
  }

  if (state.kind === "circle") {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4 rounded-[2rem] bg-gold p-6 text-on-gold sm:p-8">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ink-950 text-gold">
            <Check className="size-6" strokeWidth={3} />
          </span>
          <div>
            <p className="font-display text-2xl font-semibold">Welcome to the Growth Circle.</p>
            <p className="text-on-gold/75">
              {state.accessEndsAt
                ? `Your membership runs until ${new Date(state.accessEndsAt).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}.`
                : "Your membership is active."}
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/circle"
          className="inline-flex h-12 items-center rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright"
        >
          Enter the Circle
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 rounded-[2rem] bg-gold p-6 text-on-gold sm:p-8">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ink-950 text-gold">
          <Check className="size-6" strokeWidth={3} />
        </span>
        <div>
          <p className="font-display text-2xl font-semibold">Payment confirmed.</p>
          <p className="text-on-gold/75">A receipt is on its way to your inbox.</p>
        </div>
      </div>
      <EngagementCard engagement={state.engagement} />
    </div>
  );
}
