"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { ArrowRight, Loader2 } from "lucide-react";
import { EmptyState, LessonVideoCard } from "../../components/dashboard/DashboardCards";
import type { DashboardVideo } from "../../components/dashboard/types";
import { showError, showSuccess } from "../../lib/toast";

type UserPayload = {
  firstName: string;
  paymentStatus: boolean;
  requiresCoreOnboarding: boolean;
  hasDashboardAccess: boolean;
  onboardingStatus: string;
  country: string;
  selectedCountry: string;
  program: { code: string; name: string; price: number } | null;
  accessStatus: "overview_only" | "active" | "expired";
  selectedPriceFormatted: string;
  monthlySubscriptionFormatted: string | null;
  nextPaymentDueDate: string | null;
  accessEndDate: string | null;
};

const RENEWAL_WINDOW_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

// Calendar days until access ends, in Lagos time (0 = ends today).
function getDaysLeft(endDate: string | null) {
  if (!endDate) return null;
  const lagosDay = (time: number) => Math.floor((time + 60 * 60 * 1000) / DAY_MS);
  return lagosDay(new Date(endDate).getTime()) - lagosDay(Date.now());
}

function formatEndDate(endDate: string | null) {
  if (!endDate) return "";
  return new Date(endDate).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

type LessonsPayload = {
  paymentStatus: boolean;
  hasLessonAccess: boolean;
  accessStatus: "overview_only" | "active" | "expired";
  continueWatching: DashboardVideo[];
  payment: { amount: string; programName: string } | null;
};

// Nigeria: The Beginners Circle (free) and The Growth Circle (paid, ₦4,800/month).
const COMMUNITY_LINKS = {
  nigeriaFree: "https://chat.whatsapp.com/I8VbwI8qyL14iRAzRs408e",
  nigeriaPaid: "https://chat.whatsapp.com/GmeFycLzbDIJEVGW8zVxms",
  europeFree: "https://chat.whatsapp.com/Hn2hWo6ElP08XXNT8ow8R2?mode=gi_t",
  europePaid: "https://chat.whatsapp.com/GmeFycLzbDIJEVGW8zVxms?mode=gi_t",
};

function isNigerianCountry(country: string | null | undefined) {
  const normalized = String(country ?? "").trim().toLowerCase();
  return normalized === "nigeria" || normalized === "ng";
}

function getCommunity(user: UserPayload | null, activePaid: boolean) {
  const country = user?.selectedCountry || user?.country;
  const nigerian = isNigerianCountry(country);

  if (nigerian && activePaid) return { url: COMMUNITY_LINKS.nigeriaPaid, name: "The Growth Circle" };
  if (nigerian) return { url: COMMUNITY_LINKS.nigeriaFree, name: "The Beginners Circle" };
  if (activePaid) return { url: COMMUNITY_LINKS.europePaid, name: "our Paid Community" };
  return { url: COMMUNITY_LINKS.europeFree, name: "our Open Community" };
}

export default function StudentOverviewPage() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [manualPaymentOpen, setManualPaymentOpen] = useState(false);
  const [user, setUser] = useState<UserPayload | null>(null);
  const [lessons, setLessons] = useState<LessonsPayload | null>(null);
  const renewStarted = useRef(false);

  async function loadData() {
    try {
      const [userResponse, lessonsResponse] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/student/lessons"),
      ]);
      const userResult = await userResponse.json();
      const lessonsResult = await lessonsResponse.json();

      if (!userResponse.ok || !userResult.success) {
        throw new Error(userResult.message ?? "Could not load account.");
      }
      if (!lessonsResponse.ok || !lessonsResult.success) {
        throw new Error(lessonsResult.message ?? "Could not load lessons.");
      }

      setUser(userResult.data.user);
      setLessons(lessonsResult.data);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const reference = searchParams.get("payment_reference");
    if (!reference) return;

    async function verifyPayment() {
      setVerifying(true);
      try {
        const response = await fetch("/api/student/payments/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message ?? "Could not verify payment.");
        }
        showSuccess("Payment verified. Lessons are unlocked.");
        await loadData();
      } catch (error) {
        showError(error instanceof Error ? error.message : "Could not verify payment.");
      } finally {
        setVerifying(false);
      }
    }

    verifyPayment();
  }, [searchParams]);

  // Renewal emails link to /dashboard?renew=1, which opens Paystack directly.
  useEffect(() => {
    if (loading || !user || renewStarted.current) return;
    if (searchParams.get("renew") !== "1") return;
    renewStarted.current = true;

    const daysLeft = getDaysLeft(user.accessEndDate);
    const isActive = user.paymentStatus && user.accessStatus === "active";
    if (isActive && daysLeft !== null && daysLeft > RENEWAL_WINDOW_DAYS) {
      showSuccess(`Your membership is active until ${formatEndDate(user.accessEndDate)}.`);
      return;
    }

    void payNow();
  }, [loading, user, searchParams]);

  async function payNow() {
    if (process.env.NEXT_PUBLIC_PAYSTACK_ENABLED === "false") {
      setManualPaymentOpen(true);
      return;
    }

    setPaying(true);
    try {
      const response = await fetch("/api/student/payments/paystack/initialize", {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        if (result.details?.manualPaymentRequired) {
          setManualPaymentOpen(true);
          return;
        }

        throw new Error(result.message ?? "Could not start payment.");
      }
      if (result.data.authorization_url) {
        window.location.href = result.data.authorization_url;
      }
    } catch (error) {
      showError(error instanceof Error ? error.message : "Could not start payment.");
    } finally {
      setPaying(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-105 place-items-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const activePaid = Boolean(
    (user?.paymentStatus || lessons?.paymentStatus) &&
      (user?.accessStatus === "active" || lessons?.accessStatus === "active")
  );
  const expired = user?.accessStatus === "expired" || lessons?.accessStatus === "expired";
  const daysLeft = getDaysLeft(user?.accessEndDate ?? null);
  const showRenewal =
    activePaid && daysLeft !== null && daysLeft >= 0 && daysLeft <= RENEWAL_WINDOW_DAYS;
  const renewalPrice =
    user?.monthlySubscriptionFormatted || user?.selectedPriceFormatted || "";
  const onboardingLocked = Boolean(
    user?.requiresCoreOnboarding && !user.hasDashboardAccess
  );
  const community = getCommunity(user, activePaid);

  if (onboardingLocked) {
    const submitted = user?.onboardingStatus === "submitted";
    const rejected = user?.onboardingStatus === "rejected";

    return (
      <div className="space-y-7">
        <section className="relative overflow-visible rounded-[36px] bg-ink-800 px-7 py-16 text-white sm:px-12">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70">
            Ourtalento
          </p>
          <h1 className="mt-3 max-w-2xl text-2xl font-bold leading-tight md:text-4xl">
            {submitted
              ? "Your application is being reviewed"
              : rejected
                ? "Your application was not selected"
                : `Welcome, ${user?.firstName ?? "Student"}. Complete your onboarding to continue.`}
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 md:text-base">
            {submitted
              ? "You will be notified once an admin reviews your Ourtalento Core application. Your dashboard will unlock after approval."
              : rejected
                ? "Your dashboard remains limited to overview and settings. Please contact Ourtalento support if you need clarification."
                : "Onboarding is currently paused, so your dashboard access is not blocked by an application review."}
          </p>

          {!submitted && !rejected ? (
            <Link
              href="/dashboard/onboarding"
              className="mt-8 inline-flex rounded-xl bg-ink-950 px-6 py-4 font-semibold text-bone"
            >
              Start onboarding
            </Link>
          ) : null}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <section className="relative min-h-65 md:flex md:items-center overflow-hidden rounded-4xl bg-ink-800 px-7 py-10 text-white sm:px-12 md:min-h-80">
        <img
          src="/images/dashboard/half-globe.png"
          alt="Half globe"
          className="pointer-events-none absolute -bottom-12 -right-47.5 w-130 max-w-none translate-y-[30%] opacity-95 sm:-right-40 sm:w-165 md:-right-27.5 md:w-190 lg:-right-10"
        />

        <div className="relative z-10 max-w-xl pr-20 sm:pr-56 md:pr-0">
          <h1 className="text-2xl font-bold leading-tight md:text-3xl">
            {activePaid
              ? "Your Dreams Are Valid :)"
              : expired
                ? "Your access has expired."
                : `${user?.firstName ?? "Student"}, complete payment to unlock Ourtalento.`}
          </h1>

          <p className="mt-3 max-w-sm text-sm text-white/90 md:text-base">
            {activePaid
              ? `Keep going, ${user?.firstName ?? "Student"}. Catch up with your colleagues.`
              : expired
                ? "Renew your access to continue lessons and paid student features."
                : "Payment is required before lessons and paid student features can be unlocked."}
          </p>

          {!activePaid ? (
            <button
              type="button"
              onClick={payNow}
              disabled={paying || verifying}
              className="mt-9 rounded-xl bg-ink-950 px-6 py-4 font-semibold text-bone disabled:opacity-60"
            >
              {paying
                ? "Opening Paystack..."
                : `${expired ? "Renew Now" : "Pay Now"} - ${lessons?.payment?.amount}`}
            </button>
          ) : null}
        </div>
      </section>

      {showRenewal ? (
        <section className="flex flex-col gap-4 rounded-2xl border-2 border-block-orange bg-block-orange/10 px-5 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-bold text-bone md:text-base">
              {daysLeft === 0
                ? "Your membership ends today."
                : daysLeft === 1
                  ? "Your membership ends tomorrow."
                  : `Your membership ends in ${daysLeft} days.`}
            </p>
            <p className="mt-1 text-xs text-[rgba(245,243,238,0.72)] md:text-sm">
              Access runs until {formatEndDate(user?.accessEndDate ?? null)}. Renew now and
              your new period starts when this one ends, so you won&apos;t lose any days.
            </p>
          </div>
          <button
            type="button"
            onClick={payNow}
            disabled={paying || verifying}
            className="shrink-0 rounded-xl bg-gold px-6 py-3 text-sm font-semibold text-on-gold disabled:opacity-60"
          >
            {paying ? "Opening Paystack..." : `Renew Now${renewalPrice ? ` - ${renewalPrice}` : ""}`}
          </button>
        </section>
      ) : null}

      <section className="flex items-center justify-between gap-4 rounded-2xl border border-white/25 px-5 py-4">
        <p className="text-xs md:text-base font-semibold">
          Click here to join <br className="md:hidden" /> {community.name}
        </p>
        <a
          href={community.url}
          target="_blank"
          rel="noreferrer"
          className="w-24 md:w-auto rounded-[10px] bg-gold px-5 py-3 text-xs md:text-sm font-semibold text-on-gold"
        >
          Join Now
        </a>
      </section>

      {activePaid ? (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg md:text-xl font-bold">Continue Watching</h2>
            <Link
              href="/dashboard/lessons"
              className="inline-flex items-center gap-2 text-xs md:text-sm font-semibold"
            >
              View lessons <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {lessons?.continueWatching?.length ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {lessons.continueWatching.map((video) => (
                <LessonVideoCard key={video.id} video={video} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No recent videos yet"
              description="Open a week folder and start a lesson. Recently watched lessons will appear here."
            />
          )}
        </section>
      ) : null}

      <Dialog
        open={manualPaymentOpen}
        onClose={() => setManualPaymentOpen(false)}
        className="relative z-100"
      >
        <div className="fixed inset-0 bg-black/40" aria-hidden="true" />
        <div className="fixed inset-0 grid place-items-center px-4">
          <DialogPanel className="w-full max-w-md rounded-3xl bg-ink-950 p-7 shadow-xl">
            <DialogTitle className="text-2xl font-bold text-bone">
              Manual payment required
            </DialogTitle>
            <p className="mt-3 text-sm leading-relaxed text-ash">
              Kindly reach the program manager to make payment manually.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="https://wa.link/4qdzk0"
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-xl bg-gold px-5 py-3 font-semibold text-on-gold"
              >
                Contact Program Manager
              </a>
              <button
                type="button"
                onClick={() => setManualPaymentOpen(false)}
                className="inline-flex rounded-xl border border-white/25 px-5 py-3 font-semibold text-bone"
              >
                Close
              </button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </div>
  );
}
