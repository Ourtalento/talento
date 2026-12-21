"use client";

import { Button, Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import { Download, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AdminHeader } from "./AdminHeader";
import { DataTable, Pager, StatusChip, UrlFilters, When, type ChipTone, type Column } from "./AdminKit";
import type { AuditEntry } from "../../lib/admin-security";

export const CATEGORY_LABELS: Record<string, string> = {
  auth: "Sign-in",
  people: "People",
  community: "Community",
  library: "Library",
  booking: "Bookings",
  notification: "Notifications",
  payment: "Payments",
  content: "Content",
  security: "Security",
};
const SEVERITY: Record<string, { label: string; tone: ChipTone }> = {
  info: { label: "Info", tone: "neutral" },
  warning: { label: "Warning", tone: "gold" },
  critical: { label: "Critical", tone: "red" },
};

export function AuditColumns(): Column<AuditEntry>[] {
  return [
    { key: "when", label: "When", render: (e) => <When iso={e.at} />, width: 120 },
    {
      key: "who",
      label: "Who",
      render: (e) => (
        <div className="min-w-0 max-w-48">
          <p className="truncate text-bone">{e.actor || "Not signed in"}</p>
          <p className="truncate text-xs text-ash">{e.actorRole ? `${e.actorRole} · ` : ""}{e.actorEmail}</p>
        </div>
      ),
    },
    {
      key: "what",
      label: "What happened",
      render: (e) => (
        <span className="flex items-start gap-2">
          <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${e.severity === "critical" ? "bg-red-400" : e.severity === "warning" ? "bg-amber-400" : "bg-white/30"}`} />
          <span className="line-clamp-2">{e.summary}</span>
        </span>
      ),
    },
    { key: "category", label: "Area", render: (e) => <StatusChip label={CATEGORY_LABELS[e.category] ?? e.category} />, hideOnMobile: true },
    {
      key: "where",
      label: "From",
      render: (e) => (
        <span className="block whitespace-nowrap text-xs text-ash">
          {e.device || "—"}
          {e.ip ? <span className="block">{e.ip === "::1" || e.ip === "127.0.0.1" ? "this computer" : e.ip}</span> : null}
        </span>
      ),
      hideOnMobile: true,
    },
  ];
}

export function AuditDetail({ entry, onClose }: { entry: AuditEntry | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(entry)} onClose={onClose} fullWidth maxWidth="xs">
      {entry ? (
        <>
          <DialogTitle sx={{ pr: 6 }}>
            {entry.summary}
            <IconButton aria-label="Close" size="small" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
              <X size={18} />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers>
            <dl className="space-y-3 text-sm">
              {[
                ["When", <When key="w" iso={entry.at} relative={false} />],
                ["Who", `${entry.actor || "—"}${entry.actorEmail ? ` (${entry.actorEmail})` : ""}`],
                ["Role", entry.actorRole || "—"],
                ["Action", entry.action],
                ["Area", CATEGORY_LABELS[entry.category] ?? entry.category],
                ["Level", <StatusChip key="s" label={SEVERITY[entry.severity]?.label ?? entry.severity} tone={SEVERITY[entry.severity]?.tone} />],
                ["About", entry.target || "—"],
                ["Device", entry.device || "—"],
                ["IP address", entry.ip || "—"],
              ].map(([label, value]) => (
                <div key={String(label)} className="grid grid-cols-[6rem_1fr] gap-3">
                  <dt className="text-ash">{label}</dt>
                  <dd className="break-words text-bone">{value}</dd>
                </div>
              ))}
            </dl>
          </DialogContent>
        </>
      ) : null}
    </Dialog>
  );
}

/** Every sign-in and team change, newest first, with filters and a CSV download. */
export function AuditLogView({ entries, page, pages, total }: { entries: AuditEntry[]; page: number; pages: number; total: number }) {
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const params = useSearchParams();
  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "Security", href: "/silencekeepsitgoingtalentoprecious/dashboard/security" }}
        title="Audit log"
        description="Every sign-in and failed attempt, and every change the team makes: who, what, when, and from where. Kept for a year."
        actions={
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<Download size={16} />}
            href={`/api/admin/audit/export?${params.toString()}`}
            sx={{ height: 40 }}
          >
            Download CSV
          </Button>
        }
      />
      <UrlFilters
        searchPlaceholder="Search by person, email, IP or words"
        selects={[
          { param: "category", label: "Area", options: Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label })) },
          { param: "severity", label: "Level", options: Object.entries(SEVERITY).map(([value, s]) => ({ value, label: s.label })) },
          {
            param: "days",
            label: "Period",
            options: [
              { value: "1", label: "Last 24 hours" },
              { value: "7", label: "Last 7 days" },
              { value: "30", label: "Last 30 days" },
            ],
          },
        ]}
      />
      <div className="space-y-1">
        <DataTable
          rows={entries}
          columns={AuditColumns()}
          rowKey={(e) => e.id}
          pageSize={1000}
          onRowClick={setOpen}
          emptyTitle="Nothing logged"
          emptyBody="Sign-ins and changes show here as they happen."
        />
        <Pager page={page} pages={pages} total={total} noun={total === 1 ? "entry" : "entries"} />
      </div>
      <AuditDetail entry={open} onClose={() => setOpen(null)} />
    </div>
  );
}
