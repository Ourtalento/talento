"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  MailCheck,
  RefreshCw,
  TicketCheck,
} from "lucide-react";
import { PERSONAL_BRANDING_WORKSHOP } from "../lib/events/personal-branding-workshop";

type TicketDetails = {
  ticketId?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  amountPaid?: number;
  currency?: string;
  paymentTimestamp?: string;
  eventName?: string;
  eventDate?: string;
};

type ViewState = "verifying" | "pending" | "paid" | "failed";

export default function PersonalBrandingWorkshopSuccessPage() {
  const searchParams = useSearchParams();
  const reference =
    searchParams.get("reference") ?? searchParams.get("trxref") ?? "";
  const [state, setState] = useState<ViewState>("verifying");
  const [ticket, setTicket] = useState<TicketDetails | null>(null);
  const [qrCodeImage, setQrCodeImage] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<"sent" | "pending">("pending");
  const [message, setMessage] = useState("Confirming your Paystack payment...");
  const attempts = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const verify = useCallback(
    async (automatic = false) => {
      if (!reference) {
        setState("failed");
        setMessage(
          "The payment reference is missing. Check your Paystack confirmation or contact support."
        );
        return;
      }

      if (!automatic) {
        setState("verifying");
        setMessage("Confirming your Paystack payment...");
      }

      try {
        const response = await fetch(
          `/api/events/${PERSONAL_BRANDING_WORKSHOP.slug}/verify`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference }),
          }
        );
        const result = await response.json();

        if (response.status === 202 && result.success) {
          setState("pending");
          setMessage(
            result.data?.message ??
              "Your payment is still being confirmed. We will check again shortly."
          );

          attempts.current += 1;
          if (attempts.current < 8) {
            retryTimer.current = setTimeout(() => verify(true), 3_000);
          }
          return;
        }

        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Payment could not be verified.");
        }

        if (result.data?.paymentStatus !== "paid") {
          setState("pending");
          setMessage("Your payment is still being confirmed.");
          return;
        }

        setTicket(result.data.ticket ?? null);
        setQrCodeImage(result.data.qrCodeImage ?? null);
        setEmailStatus(result.data.emailStatus === "sent" ? "sent" : "pending");
        setState("paid");
        setMessage("Your payment is confirmed and your ticket is ready.");
      } catch (error) {
        setState("failed");
        setMessage(
          error instanceof Error
            ? error.message
            : "Payment verification could not be completed."
        );
      }
    },
    [reference]
  );

  useEffect(() => {
    attempts.current = 0;
    void verify();

    return () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [verify]);

  const amount = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(ticket?.amountPaid ?? PERSONAL_BRANDING_WORKSHOP.amount);

  if (state === "verifying" || state === "pending") {
    return (
      <main className="min-h-[70vh] bg-ink-850 px-4 py-16">
        <div className="mx-auto max-w-xl border-2 border-white/20 bg-ink-950 p-8 text-center shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]">
          <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-bone" />
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.24em] text-ash">
            Payment verification
          </p>
          <h1 className="mt-3 text-3xl text-bone">
            {state === "pending"
              ? "Still confirming your payment"
              : "Confirming your ticket"}
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-[rgba(245,243,238,0.68)]">
            {message}
          </p>
          {state === "pending" && attempts.current >= 8 ? (
            <button
              type="button"
              onClick={() => {
                attempts.current = 0;
                void verify();
              }}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink-800 px-6 py-3 font-semibold text-white"
            >
              <RefreshCw className="h-4 w-4" /> Check again
            </button>
          ) : null}
        </div>
      </main>
    );
  }

  if (state === "failed") {
    return (
      <main className="min-h-[70vh] bg-ink-850 px-4 py-16">
        <div className="mx-auto max-w-xl border-2 border-white/20 bg-ink-950 p-8 text-center shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]">
          <CircleAlert className="mx-auto h-10 w-10 text-red-400" />
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.24em] text-ash">
            Verification needs attention
          </p>
          <h1 className="mt-3 text-3xl text-bone">
            We could not confirm this ticket yet.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-[rgba(245,243,238,0.68)]">
            {message}
          </p>
          {reference ? (
            <p className="mt-3 text-xs text-ash">
              Reference:{" "}
              <span className="font-mono font-semibold">{reference}</span>
            </p>
          ) : null}
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void verify()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-ink-800 px-6 py-3 font-semibold text-white"
            >
              <RefreshCw className="h-4 w-4" /> Check payment again
            </button>
            <Link
              href={`/events/${PERSONAL_BRANDING_WORKSHOP.slug}/register`}
              className="inline-flex items-center justify-center rounded-full border-2 border-white/20 px-6 py-3 font-semibold text-bone"
            >
              Return to registration
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-ink-850 px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-4xl border-2 border-white/20 bg-ink-950 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]">
        <div className="bg-ink-800 px-6 py-8 text-white sm:px-9">
          <CheckCircle2 className="h-10 w-10 text-block-orange" />
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.24em] text-ash">
            Payment confirmed
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl">
            Your workshop ticket is ready.
          </h1>
          <p className="mt-3 max-w-2xl text-white/75">
            Thank you! You&apos;ve successfully paid for The Personal Branding
            Workshop.
          </p>
        </div>

        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.2fr_0.8fr]">
          <section>
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.18em] text-ash">
              <TicketCheck className="h-4 w-4" /> Ticket details
            </div>
            <dl className="mt-5 divide-y divide-primary/10 border-y border-white/10">
              {[
                ["Ticket ID", ticket?.ticketId ?? "—"],
                ["Name", ticket?.name ?? "—"],
                ["Amount paid", amount],
                ["Email", ticket?.email ?? "—"],
                ["Phone", ticket?.phoneNumber ?? "—"],
                [
                  "Event date",
                  ticket?.eventDate ?? PERSONAL_BRANDING_WORKSHOP.dateLabel,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]"
                >
                  <dt className="text-sm font-semibold text-ash">{label}</dt>
                  <dd className="break-words font-semibold text-bone">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex gap-3 border border-white/15 bg-ink-850 p-4 text-sm leading-6 text-bone">
              <MailCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                {emailStatus === "sent"
                  ? "Your confirmation email and QR ticket have been sent."
                  : "Your payment is confirmed. The email/QR delivery is still retrying, so keep this page and check your inbox shortly."}
              </p>
            </div>
          </section>

          <aside className="flex flex-col items-center justify-center border-2 border-white/15 bg-ink-900 p-5 text-center">
            {qrCodeImage ? (
              <img
                src={qrCodeImage}
                alt={`QR ticket ${ticket?.ticketId ?? ""}`}
                className="h-auto w-full max-w-[280px]"
              />
            ) : (
              <div className="grid min-h-64 w-full place-items-center bg-ink-850 px-5 text-sm text-ash">
                Your ticket is paid. The QR image is being regenerated and will
                also be sent by email.
              </div>
            )}
            <p className="mt-4 text-xs font-semibold text-ash">
              Present this QR code or your ticket ID at check-in.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
