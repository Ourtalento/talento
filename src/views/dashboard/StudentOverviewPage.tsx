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

  return (
    <div className="space-y-7">
      <section className="relative overflow-visible rounded-[36px] bg-primary px-7 py-20 text-white sm:px-12">
        {/* <div className="absolute -top-7 right-10 grid h-16 w-16 place-items-center rounded-[18px] bg-[#9138f5] text-3xl font-bold shadow-[0_8px_0_rgba(0,0,0,0.35)]">
          {user?.firstName?.[0] ?? "T"}
        </div> */}
        <h1 className="max-w-md text-2xl md:text-3xl font-bold leading-tight">
          {paid
            ? `Your Dreams are Valid, ${user?.firstName ?? "Student"}!`
            : `Welcome to your Dashboard, ${user?.firstName ?? "Student"}`}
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
      </section>

      <section className="flex flex-col md:flex-row items-center justify-between gap-4 rounded-2xl border border-primary/25 px-5 py-4">
        <p className="text-sm md:text-base font-semibold">
          Click here to join our {paid ? "Core Program" : "Open"} Community
        </p>
        <a
          href={process.env.NEXT_PUBLIC_COMMUNITY_URL ?? "#"}
          className="rounded-[10px] bg-primary px-5 py-3 text-xs md:text-sm font-semibold text-white"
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
