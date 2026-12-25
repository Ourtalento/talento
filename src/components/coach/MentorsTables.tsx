"use client";

import { Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable, StatusChip, type Column } from "../admin/AdminKit";
import { ActionItemsForm, MentorProfileEditor, type MentorProfileForm } from "./ShowingUpForms";

export type MentorRow = { id: string; name: string; email: string; profile: MentorProfileForm };

export type CallRow = {
  id: string;
  memberId: string;
  member: string;
  host: string;
  when: string;
  minutes: number;
  kickoff: boolean;
  status: string;
  past: boolean;
  meetingUrl: string;
  rating: number | null;
  actionItems: string[];
};

/** Hours as "Mon–Fri" style text for the table. */
function daysText(availability: MentorProfileForm["availability"]) {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = [...new Set(availability.map((a) => a.day))].sort();
  return days.length ? days.map((d) => names[d]).join(", ") : "None";
}

/** Coaches and mentors in a table; a row opens their hours, days and link in a pop-up. */
export function MentorsTable({ rows, canPublish }: { rows: MentorRow[]; canPublish: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<MentorRow | null>(null);

  const columns: Column<MentorRow>[] = [
    {
      key: "name",
      label: "Name",
      render: (r) => (
        <div>
          <div className="text-bone">{r.name}</div>
          <div className="text-xs text-ash">{r.email}</div>
        </div>
      ),
    },
    {
      key: "listed",
      label: "In the app",
      render: (r) => (r.profile.published ? <StatusChip label="Listed" tone="green" dot /> : <StatusChip label="Hidden" />),
    },
    {
      key: "kickoff",
      label: "Free calls",
      hideOnMobile: true,
      render: (r) => (r.profile.isKickoffMentor ? <StatusChip label="Takes them" tone="blue" /> : "—"),
    },
    { key: "days", label: "Days", hideOnMobile: true, render: (r) => daysText(r.profile.availability) },
    {
      key: "link",
      label: "Meeting link",
      hideOnMobile: true,
      render: (r) => (r.profile.meetingUrl ? "Set" : <StatusChip label="Missing" tone="gold" />),
    },
  ];

  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        searchText={(r) => `${r.name} ${r.email}`}
        searchPlaceholder="Search mentors"
        filters={[
          { value: "listed", label: "Listed", test: (r) => r.profile.published },
          { value: "kickoff", label: "Free calls", test: (r) => r.profile.isKickoffMentor },
          { value: "missing", label: "No link", test: (r) => !r.profile.meetingUrl },
        ]}
        onRowClick={setOpen}
        pageSize={10}
        emptyTitle="No mentors yet"
        emptyBody="Coaches and mentors appear here once they have an account."
      />
      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} fullWidth maxWidth="md" scroll="paper">
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          <span>{open?.name}</span>
          <IconButton aria-label="Close" onClick={() => setOpen(null)}>
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {open ? (
            <MentorProfileEditor
              key={open.id}
              canPublish={canPublish}
              profile={open.profile}
              onSaved={() => {
                setOpen(null);
                router.refresh();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Calls in a table; a past call opens a pop-up to add its action items. */
export function CallsTable({ rows, showHost }: { rows: CallRow[]; showHost: boolean }) {
  const [open, setOpen] = useState<CallRow | null>(null);
  const columns: Column<CallRow>[] = [
    {
      key: "member",
      label: "Member",
      render: (r) => (
        <Link href={`/coach/members/${r.memberId}`} onClick={(e) => e.stopPropagation()} className="text-bone hover:text-gold">
          {r.member}
        </Link>
      ),
    },
    ...(showHost ? [{ key: "host", label: "Host", hideOnMobile: true, render: (r: CallRow) => r.host }] : []),
    { key: "when", label: "When", render: (r) => r.when },
    { key: "length", label: "Length", hideOnMobile: true, render: (r) => `${r.minutes} min${r.kickoff ? " · free" : ""}` },
    {
      key: "status",
      label: "Status",
      render: (r) =>
        r.status === "cancelled" ? (
          <StatusChip label="Cancelled" tone="red" />
        ) : r.past ? (
          <StatusChip label={r.rating ? `Done · ${r.rating}★` : "Done"} />
        ) : (
          <StatusChip label="Coming up" tone="green" dot />
        ),
    },
    {
      key: "link",
      label: "",
      align: "right",
      render: (r) =>
        r.status === "booked" && !r.past && r.meetingUrl ? (
          <a href={r.meetingUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-sm text-gold underline">
            Join
          </a>
        ) : r.status === "booked" && r.past ? (
          <span className="text-sm text-ash">{r.actionItems.length ? `${r.actionItems.length} action items` : "Add action items"}</span>
        ) : null,
    },
  ];
  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        searchText={(r) => `${r.member} ${r.host}`}
        searchPlaceholder="Search calls"
        filters={[
          { value: "upcoming", label: "Coming up", test: (r) => r.status === "booked" && !r.past },
          { value: "past", label: "Done", test: (r) => r.status === "booked" && r.past },
          { value: "cancelled", label: "Cancelled", test: (r) => r.status === "cancelled" },
        ]}
        onRowClick={(r) => (r.status === "booked" && r.past ? setOpen(r) : undefined)}
        pageSize={10}
        emptyTitle="No calls yet"
        emptyBody="Calls members book in the app appear here."
      />
      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          <span>Action items · {open?.member}</span>
          <IconButton aria-label="Close" onClick={() => setOpen(null)}>
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>{open ? <ActionItemsForm key={open.id} bookingId={open.id} existing={open.actionItems} /> : null}</DialogContent>
      </Dialog>
    </>
  );
}
