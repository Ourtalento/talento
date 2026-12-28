"use client";

import { FormControlLabel, MenuItem, Switch, TextField } from "@mui/material";
import { Eraser, Eye, EyeOff, Pencil, Plus, Trash2, UserCheck } from "lucide-react";
import { useState } from "react";
import { AdminHeader } from "./AdminHeader";
import { ConfirmDialog, CreateButton, DataTable, FormDialog, StatusChip, useAdminApi, useQuickAction, type Column } from "./AdminKit";

export type CommunityRow = {
  slug: string;
  name: string;
  initials: string;
  tagline: string;
  kind: "campus" | "topic" | "region";
  access: "open" | "members";
  description: string;
  rules: string[];
  promptLabel: string;
  promptText: string;
  moderators: string[];
  published: boolean;
  members: number;
  removed: { id: string; name: string }[];
};

const KINDS = { topic: "Topic", region: "Region", campus: "Campus" } as const;

function CommunityFields({ community }: { community?: CommunityRow }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
        <TextField name="name" label="Name" required defaultValue={community?.name} placeholder="e.g. Ghana Community" size="small" autoFocus />
        <TextField name="initials" label="Initials" defaultValue={community?.initials} placeholder="GH" size="small" slotProps={{ htmlInput: { maxLength: 3 } }} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField name="kind" select label="Kind" defaultValue={community?.kind ?? "topic"} size="small">
          {Object.entries(KINDS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField name="access" select label="Who can post" defaultValue={community?.access ?? "members"} size="small">
          <MenuItem value="open">Everyone signed in</MenuItem>
          <MenuItem value="members">Paying members and the team</MenuItem>
        </TextField>
      </div>
      <TextField name="tagline" label="Short line" defaultValue={community?.tagline} placeholder="Ourtalento in Ghana" size="small" />
      <TextField name="description" label="About" defaultValue={community?.description} multiline minRows={2} size="small" />
      <div className="grid gap-3 sm:grid-cols-[11rem_1fr]">
        <TextField name="promptLabel" label="Pinned prompt" defaultValue={community?.promptLabel} placeholder="Monday Commit" size="small" />
        <TextField name="promptText" label="Prompt text" defaultValue={community?.promptText} placeholder="What’s the one thing you’ll finish this week?" size="small" />
      </div>
      <TextField name="rules" label="Rules, one per line" defaultValue={community?.rules.join("\n")} multiline minRows={3} size="small" />
      <TextField
        name="moderators"
        label="Moderators’ emails"
        helperText="They can remove messages in this community. Separate with commas."
        defaultValue={community?.moderators.join(", ")}
        size="small"
      />
      <FormControlLabel control={<Switch name="published" defaultChecked={community?.published ?? true} />} label="Listed in the app" />
    </>
  );
}

const toBody = (data: FormData) => ({ ...Object.fromEntries(data), published: data.get("published") === "on" });

export function CommunitiesManager({ communities }: { communities: CommunityRow[] }) {
  const call = useAdminApi();
  const quick = useQuickAction();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CommunityRow | null>(null);
  const [deleting, setDeleting] = useState<CommunityRow | null>(null);
  const [clearing, setClearing] = useState<CommunityRow | null>(null);
  const [removed, setRemoved] = useState<CommunityRow | null>(null);

  const columns: Column<CommunityRow>[] = [
    {
      key: "name",
      label: "Community",
      render: (c) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold/15 text-xs font-semibold text-gold">{c.initials}</span>
          <div className="min-w-0">
            <p className="truncate font-medium text-bone">{c.name}</p>
            <p className="truncate text-xs text-ash">{c.tagline || c.slug}</p>
          </div>
        </div>
      ),
    },
    { key: "kind", label: "Kind", render: (c) => KINDS[c.kind], hideOnMobile: true },
    {
      key: "access",
      label: "Who can post",
      render: (c) => (c.access === "open" ? <StatusChip label="Everyone" tone="blue" /> : <StatusChip label="Paying members" tone="gold" />),
      hideOnMobile: true,
    },
    { key: "members", label: "Members", align: "right", render: (c) => <span className="tabular-nums">{c.members.toLocaleString()}</span>, hideOnMobile: true },
    { key: "mods", label: "Moderators", align: "right", render: (c) => c.moderators.length || "None", hideOnMobile: true },
    {
      key: "status",
      label: "Status",
      render: (c) => (c.published ? <StatusChip label="Listed" tone="green" dot /> : <StatusChip label="Hidden" dot />),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "Community", href: "/coach/community" }}
        title="Communities"
        description="Each member picks one home community in the app and chats there. Hidden communities stay out of the app's list."
        actions={<CreateButton label="Create community" icon={<Plus size={16} />} onClick={() => setCreating(true)} />}
      />

      <DataTable
        rows={communities}
        columns={columns}
        rowKey={(c) => c.slug}
        searchText={(c) => `${c.name} ${c.tagline} ${c.slug}`}
        searchPlaceholder="Search communities"
        filters={[
          { value: "listed", label: "Listed", test: (c) => c.published },
          { value: "hidden", label: "Hidden", test: (c) => !c.published },
        ]}
        onRowClick={(c) => setEditing(c)}
        emptyTitle="No communities yet"
        emptyBody="Create the first one. Members choose a home community when they join."
        actions={(c) => [
          { label: "Edit details", icon: <Pencil size={16} />, onClick: () => setEditing(c) },
          c.published
            ? { label: "Hide from the app", icon: <EyeOff size={16} />, onClick: () => quick(`/api/coach/communities/${c.slug}`, "PATCH", { published: false }, `${c.name} is hidden.`) }
            : { label: "List in the app", icon: <Eye size={16} />, onClick: () => quick(`/api/coach/communities/${c.slug}`, "PATCH", { published: true }, `${c.name} is listed.`) },
          {
            label: `Removed members (${c.removed.length})`,
            icon: <UserCheck size={16} />,
            onClick: () => setRemoved(c),
            disabled: !c.removed.length,
          },
          { label: "Clear chat history", icon: <Eraser size={16} />, danger: true, divider: true, onClick: () => setClearing(c) },
          { label: "Delete community", icon: <Trash2 size={16} />, danger: true, onClick: () => setDeleting(c) },
        ]}
      />

      <FormDialog
        open={creating}
        title="Create a community"
        submitLabel="Create community"
        onClose={() => setCreating(false)}
        onSubmit={async (data) => {
          await call("/api/coach/communities", "POST", toBody(data), "Community created.");
        }}
      >
        <CommunityFields />
      </FormDialog>

      <FormDialog
        key={editing?.slug ?? "none"}
        open={Boolean(editing)}
        title={editing ? `Edit ${editing.name}` : "Edit"}
        submitLabel="Save changes"
        onClose={() => setEditing(null)}
        onSubmit={async (data) => {
          await call(`/api/coach/communities/${editing!.slug}`, "PUT", toBody(data), "Saved.");
        }}
      >
        {editing ? <CommunityFields community={editing} /> : null}
      </FormDialog>

      <ConfirmDialog
        open={Boolean(clearing)}
        title={`Clear the ${clearing?.name ?? "community"} chat?`}
        body={
          <>
            Every message in this community’s chat is deleted for everyone, including photos, voice notes and weekly commits. Members stay in the
            community and can keep chatting. This can’t be undone.
          </>
        }
        confirmLabel="Clear chat history"
        typeToConfirm={clearing?.name}
        onClose={() => setClearing(null)}
        onConfirm={async ({ confirm }) => {
          await call(`/api/coach/communities/${clearing!.slug}/clear-chat`, "POST", { confirm }, "Chat history cleared.");
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name ?? "community"}?`}
        body={
          <>
            Its chat is closed and its {deleting?.members ?? 0} members are asked to choose another community next time they open the app. Messages are
            kept for reports. This can’t be undone.
          </>
        }
        confirmLabel="Delete community"
        typeToConfirm={deleting?.name}
        onClose={() => setDeleting(null)}
        onConfirm={async ({ confirm }) => {
          await call(`/api/coach/communities/${deleting!.slug}`, "DELETE", { confirm }, "Community deleted.");
        }}
      />

      <FormDialog
        open={Boolean(removed)}
        title={`Removed from ${removed?.name ?? ""}`}
        description="People removed after a report. Letting someone back in lets them rejoin and post again."
        submitLabel="Done"
        onClose={() => setRemoved(null)}
        onSubmit={() => undefined}
      >
        <ul className="divide-y divide-white/10">
          {removed?.removed.map((person) => (
            <li key={person.id} className="flex items-center justify-between gap-3 py-2.5 text-sm text-bone">
              {person.name}
              <button
                type="button"
                className="rounded-full px-3 py-1 text-xs text-gold ring-1 ring-gold/40 hover:bg-gold/10"
                onClick={async () => {
                  await quick(`/api/coach/communities/${removed.slug}/unban`, "POST", { userId: person.id }, `${person.name} can rejoin.`);
                  setRemoved({ ...removed, removed: removed.removed.filter((p) => p.id !== person.id) });
                }}
              >
                Let back in
              </button>
            </li>
          ))}
        </ul>
      </FormDialog>
    </div>
  );
}
