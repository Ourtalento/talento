"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Loader2, Mail } from "lucide-react";
import type { ClientEngagement } from "../../lib/consulting";
import EngagementCard from "./EngagementCard";

type Account = { needsPasswordSetup: boolean; email: string };
type State =
  | { kind: "verifying" }
  | ({ kind: "paid"; engagement: ClientEngagement } & Account)
  | ({ kind: "circle"; accessEndsAt: string | null } & Account)
  | { kind: "error"; message: string };

/** Paid without an account: point them to the setup link in their inbox. */
function SetupNotice({ email }: { email: string }) {
  return (
    <div className="flex gap-4 rounded-[2rem] bg-ink-900 p-6 ring-1 ring-gold/30 sm:p-8">
      <Mail className="mt-1 size-6 shrink-0 text-gold" />
      <div>
        <p className="font-display text-xl text-bone">Set up your dashboard</p>
        <p className="mt-1 text-ash">
          We&apos;ve emailed {email} a link to choose your password. Your dashboard holds your sessions,
          your Brand Vault and everything Precious delivers.
        </p>
      </div>
    </div>
  );
}

export default function PaymentComplete({ reference, token = "" }: { reference: string; token?: string }) {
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
      body: JSON.stringify({ reference, token }),
    })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!active) return;
        const account = {
          needsPasswordSetup: Boolean(result?.data?.needsPasswordSetup),
          email: String(result?.data?.email ?? ""),
        };
        if (response.ok && result?.success && result.data.circle) {
          setState({ kind: "circle", accessEndsAt: result.data.circle.accessEndsAt, ...account });
        } else if (response.ok && result?.success) {
          setState({ kind: "paid", engagement: result.data.engagement, ...account });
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
  }, [reference, token, attempt]);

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
          <Link href="/contact" className="inline-flex h-12 items-center rounded-full px-6 text-bone ring-1 ring-white/15">
            Contact us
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
        {state.needsPasswordSetup ? (
          <SetupNotice email={state.email} />
        ) : (
          <Link
            href="/dashboard/circle"
            className="inline-flex h-12 items-center rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright"
          >
            Enter the Circle
          </Link>
        )}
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
      <EngagementCard engagement={state.engagement} showDashboardLink={!state.needsPasswordSetup} />
      {state.needsPasswordSetup ? <SetupNotice email={state.email} /> : null}
    </div>
  );
}
