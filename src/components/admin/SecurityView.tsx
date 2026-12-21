"use client";

import { ShieldCheck, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { showError } from "../../lib/toast";
import { AdminHeader, StatGrid } from "./AdminHeader";
import { DataTable, When, useAdminApi, type Column } from "./AdminKit";
import { AuditColumns, AuditDetail } from "./AuditLogView";
import type { AuditEntry, SecurityOverview } from "../../lib/admin-security";

const BASE = "/silencekeepsitgoingtalentoprecious/dashboard";

type Failed = { email?: string; ip?: string; attempts: number; last: string };
type Suspended = SecurityOverview["suspended"][number];
type Admin = SecurityOverview["admins"][number];

/** Sign-in health, risky changes, suspended accounts and who has admin access. */
export function SecurityView({ overview }: { overview: SecurityOverview }) {
  const call = useAdminApi();
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const alarm = overview.failedAdmin > 0 || overview.failedByIp.some((r) => r.attempts >= 10);

  const failedColumns = (key: "email" | "ip", label: string): Column<Failed>[] => [
    { key, label, render: (r) => <span className="break-all text-bone">{r[key]}</span> },
    {
      key: "n",
      label: "Attempts",
      align: "right",
      render: (r) => <span className={`tabular-nums ${r.attempts >= 10 ? "text-red-300" : r.attempts >= 5 ? "text-amber-300" : ""}`}>{r.attempts}</span>,
    },
    { key: "last", label: "Last try", render: (r) => <When iso={r.last} /> },
  ];

  return (
    <div className="space-y-8">
      <AdminHeader
        crumb={{ label: "Security", href: `${BASE}/security` }}
        title="Security"
        description="How sign-ins are going, risky changes in the last week, suspended accounts and who has admin access. Everything here comes from the audit log."
        actions={
          <Link href={`${BASE}/audit`} className="inline-flex h-10 items-center rounded-full px-4 text-sm text-bone ring-1 ring-white/15 hover:ring-gold/60">
            Open the audit log
          </Link>
        }
      />

      <div
        className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ${alarm ? "bg-red-500/10 text-red-100 ring-red-400/30" : "bg-emerald-500/10 text-emerald-100 ring-emerald-400/25"}`}
      >
        {alarm ? <ShieldAlert size={18} className="mt-0.5 shrink-0" /> : <ShieldCheck size={18} className="mt-0.5 shrink-0" />}
        <p>
          {alarm
            ? `Worth a look: ${overview.failedAdmin ? `${overview.failedAdmin} failed admin sign-in${overview.failedAdmin === 1 ? "" : "s"} this week` : "many failed sign-ins from one address"}. Check the lists below; suspend or sign out anyone who looks wrong.`
            : "Nothing unusual. No failed admin sign-ins this week and no address trying again and again."}
        </p>
      </div>

      <StatGrid
        stats={[
          { label: "Sign-ins (24 h)", value: overview.signIns, tone: "good", href: `${BASE}/audit?category=auth&days=1` },
          { label: "Failed sign-ins (24 h)", value: overview.failed, tone: overview.failed > 20 ? "warn" : "default", href: `${BASE}/audit?category=auth&severity=warning&days=1` },
          { label: "Failed admin sign-ins (7 days)", value: overview.failedAdmin, tone: overview.failedAdmin ? "bad" : "default", href: `${BASE}/audit?severity=critical&days=7` },
          { label: "Suspended accounts", value: overview.suspended.length, href: `${BASE}/people?status=suspended` },
          { label: "Admins · coaches", value: `${overview.admins.length} · ${overview.coaches}` },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-base font-medium text-bone">Failed sign-ins by email (24 h)</h2>
          <DataTable
            rows={overview.failedByEmail}
            columns={failedColumns("email", "Email")}
            rowKey={(r) => r.email ?? ""}
            emptyTitle="None"
            emptyBody="No failed sign-ins in the last day."
            actions={(r) => [{ label: "Show in the audit log", href: `${BASE}/audit?q=${encodeURIComponent(r.email ?? "")}` }]}
          />
        </section>
        <section className="space-y-3">
          <h2 className="text-base font-medium text-bone">Failed sign-ins by IP address (24 h)</h2>
          <DataTable
            rows={overview.failedByIp}
            columns={failedColumns("ip", "IP address")}
            rowKey={(r) => r.ip ?? ""}
            emptyTitle="None"
            emptyBody="No failed sign-ins in the last day."
            actions={(r) => [{ label: "Show in the audit log", href: `${BASE}/audit?q=${encodeURIComponent(r.ip ?? "")}` }]}
          />
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-bone">Warnings and critical events (7 days)</h2>
        <DataTable
          rows={overview.risky}
          columns={AuditColumns()}
          rowKey={(e) => e.id}
          onRowClick={setOpen}
          pageSize={10}
          emptyTitle="Nothing risky this week"
          emptyBody="Suspensions, deletions, new admins, cancelled calls and failed sign-ins show here."
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-base font-medium text-bone">Suspended accounts</h2>
          <DataTable<Suspended>
            rows={overview.suspended}
            columns={[
              {
                key: "who",
                label: "Person",
                render: (s) => (
                  <div className="min-w-0">
                    <p className="truncate text-bone">{s.name}</p>
                    <p className="truncate text-xs text-ash">{s.email}</p>
                  </div>
                ),
              },
              { key: "why", label: "Reason", render: (s) => <span className="line-clamp-2 text-ash">{s.reason || "—"}</span>, hideOnMobile: true },
              { key: "since", label: "Since", render: (s) => <When iso={s.since} /> },
            ]}
            rowKey={(s) => s.id}
            emptyTitle="Nobody is suspended"
            emptyBody="Suspend someone from Users when they break the rules or their account looks taken over."
            actions={(s) => [
              {
                label: "Lift suspension",
                icon: <ShieldCheck size={16} />,
                onClick: () =>
                  call(`/api/admin/people/${s.id}`, "PATCH", { action: "restore" }, `${s.name} can sign in again.`).catch((error: Error) => showError(error.message)),
              },
            ]}
          />
        </section>
        <section className="space-y-3">
          <h2 className="flex items-center justify-between text-base font-medium text-bone">
            People with admin access
            <Link href={`${BASE}/admin-manager`} className="text-sm font-normal text-gold hover:text-gold-bright">
              Manage admins
            </Link>
          </h2>
          <DataTable<Admin>
            rows={overview.admins}
            columns={[
              {
                key: "who",
                label: "Admin",
                render: (a) => (
                  <div className="min-w-0">
                    <p className="truncate text-bone">{a.name}</p>
                    <p className="truncate text-xs text-ash">{a.email}</p>
                  </div>
                ),
              },
              { key: "seen", label: "Last seen", render: (a) => <When iso={a.lastSeenAt} /> },
              { key: "since", label: "Admin since", render: (a) => <When iso={a.since} relative={false} />, hideOnMobile: true },
            ]}
            rowKey={(a) => a.id}
            emptyTitle="No admins"
            emptyBody="Add one in Admins."
          />
        </section>
      </div>

      <AuditDetail entry={open} onClose={() => setOpen(null)} />
    </div>
  );
}
