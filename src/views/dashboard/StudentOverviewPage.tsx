"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PortalHeroSkeleton,
  PortalPanelGridSkeleton,
  PortalStatGridSkeleton,
} from "../../components/portal/PortalSkeletons";
import { showError } from "../../lib/toast";

type UserPayload = {
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  paymentStatus: boolean;
  program: { name: string; label: string; price: number } | null;
};

export default function StudentOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserPayload | null>(null);
  const [lessonCount, setLessonCount] = useState(0);

  useEffect(() => {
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
        setLessonCount(lessonsResult.data.lessons.length);
      } catch (error) {
        console.error(error);
        showError(error instanceof Error ? error.message : "Could not load dashboard.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton />
        <PortalStatGridSkeleton count={3} />
        <PortalPanelGridSkeleton count={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-neutral">
          Welcome Back
        </p>
        <h1 className="mt-3 text-4xl text-primary">
          {user?.firstName}, here’s your student dashboard.
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[rgba(37,37,37,0.68)]">
          Track your payment status, access your lessons when unlocked, and keep
          your account details up to date.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
            Selected Program
          </p>
          <p className="mt-3 text-2xl text-primary">
            {user?.program?.name ?? "Not selected"}
          </p>
        </div>

        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
            Payment Status
          </p>
          <p className="mt-3 text-2xl text-primary">
            {user?.paymentStatus ? "Paid" : "Pending"}
          </p>
        </div>

        <div className="border-2 border-primary bg-white-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral">
            Lessons Available
          </p>
          <p className="mt-3 text-2xl text-primary">{lessonCount}</p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Link
          href="/dashboard/lessons"
          className="border-2 border-primary bg-primary p-6 text-white shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70">
            Lessons
          </p>
          <h2 className="mt-3 text-3xl">Go To Your Learning Library</h2>
        </Link>

        <Link
          href="/dashboard/account-settings"
          className="border-2 border-primary bg-white-soft p-6 shadow-[8px_8px_0_0_rgba(37,37,37,0.12)]"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-neutral">
            Account
          </p>
          <h2 className="mt-3 text-3xl text-primary">Manage Your Profile</h2>
        </Link>
      </div>
    </div>
  );
}
