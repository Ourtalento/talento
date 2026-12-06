"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Switch } from "@mui/material";
import {
  PortalHeroSkeleton,
  PortalPanelGridSkeleton,
  PortalStatGridSkeleton,
} from "../../components/portal/PortalSkeletons";
import { showError, showSuccess } from "../../lib/toast";

type Metrics = {
  students: number;
  paidStudents: number;
  verifiedStudents: number;
  admins: number;
  lessons: number;
};

type Settings = {
  nigerianFreeProgramEnabled: boolean;
};

const metricLabels: Array<{ key: keyof Metrics; label: string }> = [
  { key: "students", label: "Total Students" },
  { key: "paidStudents", label: "Paid Students" },
  { key: "verifiedStudents", label: "Verified Students" },
  { key: "admins", label: "Admins" },
  { key: "lessons", label: "Lessons" },
];

export default function AdminOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [metricsResponse, settingsResponse] = await Promise.all([
          fetch("/api/admin/metrics"),
          fetch("/api/admin/settings"),
        ]);
        const metricsResult = await metricsResponse.json();
        const settingsResult = await settingsResponse.json();

        if (!metricsResponse.ok || !metricsResult.success) {
          throw new Error(metricsResult.message ?? "Could not load metrics.");
        }
        if (!settingsResponse.ok || !settingsResult.success) {
          throw new Error(settingsResult.message ?? "Could not load settings.");
        }

        setMetrics(metricsResult.data);
        setSettings(settingsResult.data);
      } catch (error) {
        console.error(error);
        showError(
          error instanceof Error ? error.message : "Could not load dashboard."
        );
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  async function updateFreeProgramEnabled(enabled: boolean) {
    const previousSettings = settings;
    setSettings({ nigerianFreeProgramEnabled: enabled });
    setSavingSettings(true);

    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nigerianFreeProgramEnabled: enabled }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message ?? "Could not update settings.");
      }

      setSettings(result.data);
      showSuccess(enabled ? "Nigerian free plan enabled." : "Nigerian free plan disabled.");
    } catch (error) {
      console.error(error);
      if (previousSettings) setSettings(previousSettings);
      showError(error instanceof Error ? error.message : "Could not update settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PortalHeroSkeleton />
        <PortalStatGridSkeleton count={5} columnsClassName="md:grid-cols-2 xl:grid-cols-5" />
        <PortalPanelGridSkeleton count={3} columnsClassName="lg:grid-cols-3" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ash">
          Overview
        </p>
        <h1 className="mt-3 text-4xl text-bone">Talento admin dashboard</h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgba(245,243,238,0.68)]">
          Monitor students, paid enrollments, lessons, and admins from one
          operational workspace. Use the panels below to move quickly between
          the core workflows.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-5">
        {metricLabels.map((item) => (
          <div
            key={item.key}
            className="border-2 border-white/20 bg-ink-950 p-5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ash">
              {item.label}
            </p>
            <p className="mt-3 text-4xl text-bone">
              {metrics?.[item.key] ?? 0}
            </p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-4 border-2 border-white/20 bg-ink-950 p-5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ash">
            Nigerian Free Program
          </p>
          <h2 className="mt-2 text-2xl text-bone">
            {settings?.nigerianFreeProgramEnabled ? "Available" : "Unavailable"}
          </h2>
          <p className="mt-2 text-sm text-[rgba(245,243,238,0.68)]">
            Turn this off to remove the free Core plan from Nigerian registrations.
          </p>
        </div>
        <Switch
          checked={Boolean(settings?.nigerianFreeProgramEnabled)}
          disabled={savingSettings || !settings}
          onChange={(event) => updateFreeProgramEnabled(event.target.checked)}
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-4">
        <Link
          href="/silencekeepsitgoingtalentoprecious/dashboard/users"
          className="border-2 border-white/20 bg-gold p-6 text-on-gold shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/70">
            User Management
          </p>
          <h2 className="mt-3 text-3xl">Review students and confirm payments</h2>
        </Link>

        <Link
          href="/silencekeepsitgoingtalentoprecious/dashboard/lessons"
          className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ash">
            Lessons
          </p>
          <h2 className="mt-3 text-3xl text-bone">Upload and manage videos</h2>
        </Link>

        <Link
          href="/silencekeepsitgoingtalentoprecious/dashboard/growth-emails"
          className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ash">
            Growth Emails
          </p>
          <h2 className="mt-3 text-3xl text-bone">Send bulk student emails</h2>
        </Link>

        <Link
          href="/silencekeepsitgoingtalentoprecious/dashboard/admin-manager"
          className="border-2 border-white/20 bg-ink-950 p-6 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ash">
            Admin Manager
          </p>
          <h2 className="mt-3 text-3xl text-bone">
            Add admins and manage security
          </h2>
        </Link>
      </section>
    </div>
  );
}
