"use client";

import { TextField } from "@mui/material";
import { Archive, ArchiveRestore, Pencil, Plus, UserMinus, Users } from "lucide-react";
import { useState } from "react";
import { AdminHeader } from "./AdminHeader";
import { ConfirmDialog, CreateButton, DataTable, FormDialog, StatusChip, When, useAdminApi, useQuickAction, type Column } from "./AdminKit";

export type PodRow = {
  id: string;
  name: string;
  checkIn: string;
  members: { id: string; name: string; email: string }[];
  archived: boolean;
  createdAt: string;
};

export function PodsManager({ pods }: { pods: PodRow[] }) {
  const call = useAdminApi();
  const quick = useQuickAction();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<PodRow | null>(null);
  const [managing, setManaging] = useState<PodRow | null>(null);
  const [archiving, setArchiving] = useState<PodRow | null>(null);
  // The dialog shows the latest members after a refresh.
  const current = managing ? (pods.find((p) => p.id === managing.id) ?? managing) : null;

  const columns: Column<PodRow>[] = [
    {
      key: "name",
      label: "Pod",
      render: (p) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-bone">{p.name}</p>
          <p className="truncate text-xs text-ash">{p.checkIn || "No check-in set"}</p>
        </div>
      ),
    },
    {
      key: "members",
      label: "Members",
      render: (p) => (
        <span className="text-sm text-ash">
          <span className="tabular-nums text-bone">{p.members.length}</span>
          <span className="hidden md:inline"> · {p.members.slice(0, 3).map((m) => m.name.split(" ")[0]).join(", ")}{p.members.length > 3 ? "…" : ""}</span>
        </span>
      ),
    },
    { key: "created", label: "Created", render: (p) => <When iso={p.createdAt} />, hideOnMobile: true },
    { key: "status", label: "Status", render: (p) => (p.archived ? <StatusChip label="Archived" dot /> : <StatusChip label="Active" tone="green" dot />) },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "Community", href: "/coach/community" }}
        title="Pods"
        description="Small groups of up to 20 you put together for accountability. Members get a push when they’re added."
        actions={<CreateButton label="Create pod" icon={<Plus size={16} />} onClick={() => setCreating(true)} />}
      />

      <DataTable
        rows={pods}
        columns={columns}
        rowKey={(p) => p.id}
        searchText={(p) => `${p.name} ${p.checkIn} ${p.members.map((m) => `${m.name} ${m.email}`).join(" ")}`}
        searchPlaceholder="Search pods or members"
        filters={[
          { value: "active", label: "Active", test: (p) => !p.archived },
          { value: "archived", label: "Archived", test: (p) => p.archived },
        ]}
        onRowClick={(p) => setManaging(p)}
        emptyTitle="No pods yet"
        emptyBody="Create one with at least two members."
        actions={(p) => [
          { label: "Members", icon: <Users size={16} />, onClick: () => setManaging(p) },
          { label: "Rename or change check-in", icon: <Pencil size={16} />, onClick: () => setEditing(p) },
          p.archived
            ? { label: "Restore", icon: <ArchiveRestore size={16} />, divider: true, onClick: () => quick(`/api/coach/pods/${p.id}`, "PATCH", { archived: false }, `${p.name} is back.`) }
            : { label: "Archive", icon: <Archive size={16} />, danger: true, divider: true, onClick: () => setArchiving(p) },
        ]}
      />

      <FormDialog
        open={creating}
        title="Create a pod"
        submitLabel="Create pod"
        onClose={() => setCreating(false)}
        onSubmit={async (data) => {
          await call("/api/coach/pods", "POST", Object.fromEntries(data), "Pod created. Members got a push.");
        }}
      >
        <TextField name="name" label="Pod name" required placeholder="e.g. Pod 8" size="small" autoFocus />
        <TextField name="checkIn" label="Check-in" placeholder="Sunday 7pm. One win, one blocker." size="small" />
        <TextField
          name="members"
          label="Members’ emails"
          required
          multiline
          minRows={3}
          helperText="At least two, separated by commas or new lines."
          size="small"
        />
      </FormDialog>

      <FormDialog
        key={editing?.id ?? "none"}
        open={Boolean(editing)}
        title={`Edit ${editing?.name ?? "pod"}`}
        submitLabel="Save"
        onClose={() => setEditing(null)}
        onSubmit={async (data) => {
          await call(`/api/coach/pods/${editing!.id}`, "PATCH", Object.fromEntries(data), "Saved.");
        }}
      >
        <TextField name="name" label="Pod name" required defaultValue={editing?.name} size="small" autoFocus />
        <TextField name="checkIn" label="Check-in" defaultValue={editing?.checkIn} size="small" />
      </FormDialog>

      <FormDialog
        key={`m-${current?.id ?? "none"}`}
        open={Boolean(current)}
        title={`${current?.name ?? "Pod"} · ${current?.members.length ?? 0} members`}
        submitLabel="Add member"
        onClose={() => setManaging(null)}
        onSubmit={async (data, form) => {
          const add = String(data.get("add") ?? "").trim();
          if (!add) throw new Error("Type an email to add someone.");
          await call(`/api/coach/pods/${current!.id}`, "PATCH", { add }, "Added. They got a push.");
          form.reset();
        }}
        stayOpen
      >
        <ul className="divide-y divide-white/10">
          {current?.members.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm text-bone">{member.name}</p>
                <p className="truncate text-xs text-ash">{member.email}</p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${member.name}`}
                className="rounded-full p-2 text-ash hover:bg-red-500/10 hover:text-red-300"
                onClick={() => quick(`/api/coach/pods/${current.id}`, "PATCH", { remove: member.id }, `${member.name} removed.`)}
              >
                <UserMinus size={16} />
              </button>
            </li>
          ))}
        </ul>
        <TextField name="add" label="Add by email" placeholder="ada@example.com" size="small" />
      </FormDialog>

      <ConfirmDialog
        open={Boolean(archiving)}
        title={`Archive ${archiving?.name ?? "pod"}?`}
        body="Members won’t see this pod any more. You can restore it later; messages are kept."
        confirmLabel="Archive"
        onClose={() => setArchiving(null)}
        onConfirm={async () => {
          await call(`/api/coach/pods/${archiving!.id}`, "PATCH", { archived: true }, "Pod archived.");
        }}
      />
    </div>
  );
}
