"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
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
  program: { name: string; price: number } | null;
};

type LessonsPayload = {
  paymentStatus: boolean;
  continueWatching: DashboardVideo[];
  payment: { amount: string; programName: string } | null;
};

export default function StudentOverviewPage() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [user, setUser] = useState<UserPayload | null>(null);
  const [lessons, setLessons] = useState<LessonsPayload | null>(null);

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

  async function payNow() {
    setPaying(true);
    try {
      const response = await fetch("/api/student/payments/paystack/initialize", {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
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

  const paid = Boolean(user?.paymentStatus || lessons?.paymentStatus);
  const onboardingLocked = Boolean(
    user?.requiresCoreOnboarding && !user.hasDashboardAccess
  );

  if (onboardingLocked) {
    const submitted = user?.onboardingStatus === "submitted";
    const rejected = user?.onboardingStatus === "rejected";

    return (
      <div className="space-y-7">
        <section className="relative overflow-visible rounded-[36px] bg-primary px-7 py-16 text-white sm:px-12">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70">
            Talento Core Program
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
              ? "You will be notified once an admin reviews your Talento Core application. Your dashboard will unlock after approval."
              : rejected
                ? "Your dashboard remains limited to overview and settings. Please contact Talento support if you need clarification."
                : "Because you selected the free Nigeria Core Program, we need a final application review before your lessons and resources can be unlocked."}
          </p>

          {!submitted && !rejected ? (
            <Link
              href="/dashboard/onboarding"
              className="mt-8 inline-flex rounded-xl bg-white-soft px-6 py-4 font-semibold text-primary"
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
      <section className="relative overflow-hidden rounded-[36px] bg-primary px-7 py-20 text-white sm:px-12">
        <img
          src="/images/dashboard/globe.GIF"
          alt="Rotating globe"
          className="pointer-events-none absolute -right-16 top-1/2 hidden w-64 -translate-y-1/2 opacity-90 md:block lg:w-80"
        />

        <div className="relative z-10">
          <h1 className="max-w-md text-2xl md:text-3xl font-bold leading-tight">
            {paid
              ? `Your Dreams are Valid, ${user?.firstName ?? "Student"}!`
              : `${user?.firstName ?? "Student"}, Welcome to talento get ready for your cohort.`}
          </h1>

          <p className="mt-3 max-w-sm text-sm md:text-base text-white/90">
            {paid
              ? "Don’t stop learning, catch up with your colleagues"
              : "Kindly, complete your enrollment to get access to classes"}
          </p>

          {!paid ? (
            <button
              type="button"
              onClick={payNow}
              disabled={paying || verifying}
              className="mt-9 rounded-xl bg-white-soft px-6 py-4 font-semibold text-primary disabled:opacity-60"
            >
              {paying ? "Opening Paystack..." : `Pay Now - ${lessons?.payment?.amount}`}
            </button>
          ) : null}
        </div>
      </section>

      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-primary/25 px-5 py-4">
        <p className="text-sm md:text-base font-semibold">
          Click here to join our <br className="md:hidden" /> {paid ? "Core Program" : "Open"} Community
        </p>
        <a
          href={process.env.NEXT_PUBLIC_COMMUNITY_URL ?? "#"}
          className="w-24 md:w-auto rounded-[10px] bg-primary px-5 py-3 text-xs md:text-sm font-semibold text-white"
        >
          Join Now
        </a>
      </section>

      {paid ? (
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
    </div>
  );
}
