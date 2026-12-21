"use client";

import { Button, Dialog, DialogContent, DialogTitle, IconButton, useMediaQuery } from "@mui/material";
import { BellRing, Crown, FlaskConical, Mail, Send, User, UserX, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnnouncementComposer, ResumeBroadcast, type Audience, type ComposerPerson } from "../coach/AnnouncementForms";
import { showSuccess } from "../../lib/toast";
import { AdminHeader, StatGrid } from "./AdminHeader";
import { DataTable, StatusChip, When, type Column } from "./AdminKit";
import type { BroadcastSummary } from "../../lib/broadcasts";

const AUDIENCE_LABELS: Record<string, string> = {
  all: "Everyone",
  paid: "Paying members",
  unpaid: "Non-paying",
  users: "Chosen people",
  emails: "Email addresses",
};

type Reach = { members: number; paid: number; unpaid: number; phones: number; peopleWithPhones: number };

type Preset = { key: string; title: string; audience?: Audience; people?: ComposerPerson[]; email?: boolean };

/** Push and email to everyone, paying or non-paying members, one person, or a list of addresses. */
export function NotificationsCenter({
  broadcasts,
  me,
  reach,
  start,
}: {
  broadcasts: BroadcastSummary[];
  me: ComposerPerson;
  reach: Reach;
  /** Someone to write to straight away (from "Send a notification" on the Users page). */
  start?: ComposerPerson | null;
}) {
  const router = useRouter();
  const phone = useMediaQuery("(max-width:599px)");
  const [preset, setPreset] = useState<Preset | null>(start ? { key: `to-${start.id}`, title: `Notify ${start.name}`, people: [start] } : null);

  const presets: { icon: React.ReactNode; label: string; hint: string; preset: Preset }[] = [
    { icon: <Users size={18} />, label: "Everyone", hint: `${reach.members.toLocaleString()} members`, preset: { key: "all", title: "Notify everyone", audience: "all" } },
    { icon: <Crown size={18} />, label: "Paying members", hint: `${reach.paid.toLocaleString()} with Growth Circle`, preset: { key: "paid", title: "Notify paying members", audience: "paid" } },
    { icon: <UserX size={18} />, label: "Non-paying", hint: `${reach.unpaid.toLocaleString()} without it`, preset: { key: "unpaid", title: "Notify non-paying members", audience: "unpaid" } },
    { icon: <User size={18} />, label: "One person", hint: "Search by name or email", preset: { key: "users", title: "Notify someone", audience: "users" } },
    { icon: <Mail size={18} />, label: "Email list", hint: "Paste addresses", preset: { key: "emails", title: "Email a list", audience: "emails", email: true } },
  ];

  const columns: Column<BroadcastSummary>[] = [
    {
      key: "title",
      label: "Notification",
      render: (b) => (
        <div className="min-w-0 max-w-md">
          <p className="truncate font-medium text-bone">{b.title}</p>
          <p className="line-clamp-1 text-xs text-ash">{b.message}</p>
        </div>
      ),
    },
    { key: "audience", label: "To", render: (b) => <StatusChip label={AUDIENCE_LABELS[b.audience] ?? b.audience} tone="blue" /> },
    {
      key: "channels",
      label: "By",
      render: (b) => (
        <span className="flex gap-1">
          {b.channels.push ? <StatusChip label="Push" tone="gold" /> : null}
          {b.channels.email ? <StatusChip label="Email" tone="purple" /> : null}
        </span>
      ),
      hideOnMobile: true,
    },
    {
      key: "reach",
      label: "Reached",
      render: (b) => (
        <span className="text-xs text-ash">
          <span className="text-sm tabular-nums text-bone">{b.recipients.toLocaleString()}</span> people
          {b.channels.push ? <span className="block">{b.pushed} phones · {b.inboxed} inboxes</span> : null}
          {b.channels.email ? <span className="block">{b.emailed} emailed</span> : null}
          {b.failed ? <span className="block text-red-300">{b.failed} failed</span> : null}
        </span>
      ),
    },
    { key: "by", label: "Sent by", render: (b) => b.sentBy || "—", hideOnMobile: true },
    { key: "when", label: "When", render: (b) => <When iso={b.createdAt} /> },
    { key: "status", label: "Status", render: (b) => (b.status === "sending" ? <ResumeBroadcast id={b.id} /> : <StatusChip label="Sent" tone="green" dot />) },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "App", href: "/coach/notifications" }}
        title="Notifications"
        description="Send a push notification, an email, or both. Pushes also land in each person’s in-app inbox. People who turned announcements off are skipped, and every email has an unsubscribe link."
        actions={
          <>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<FlaskConical size={16} />}
              onClick={() => setPreset({ key: "test", title: "Send a test to yourself", people: [me] })}
              sx={{ height: 40 }}
            >
              Test on my phone
            </Button>
            <Button variant="contained" startIcon={<Send size={16} />} onClick={() => setPreset({ key: "new", title: "New notification" })} sx={{ height: 40 }}>
              New notification
            </Button>
          </>
        }
      />

      <StatGrid
        stats={[
          { label: "Members", value: reach.members },
          { label: "Paying", value: reach.paid, tone: "good" },
          { label: "Non-paying", value: reach.unpaid },
          { label: "Phones that get push", value: reach.phones, hint: `${reach.peopleWithPhones.toLocaleString()} people` },
          { label: "Sent so far", value: broadcasts.length },
        ]}
      />

      {reach.phones === 0 ? (
        <p className="rounded-2xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-400/30">
          No phone has registered for push yet. Pushes still land in the in-app inbox. Once Firebase and the Apple push key are set up and people
          install the new build, phones appear here.
        </p>
      ) : null}

      <section aria-label="Quick send" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setPreset(p.preset)}
            className="group flex flex-col items-start gap-2 rounded-2xl bg-ink-900 p-4 text-left ring-1 ring-white/10 transition hover:ring-gold/50"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-gold/10 text-gold">{p.icon}</span>
            <span>
              <span className="block text-sm font-medium text-bone">{p.label}</span>
              <span className="block text-xs text-ash">{p.hint}</span>
            </span>
          </button>
        ))}
      </section>

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-medium text-bone">
          <BellRing size={16} className="text-gold" /> History
        </h2>
        <DataTable
          rows={broadcasts}
          columns={columns}
          rowKey={(b) => b.id}
          searchText={(b) => `${b.title} ${b.message} ${b.sentBy}`}
          searchPlaceholder="Search sent notifications"
          filters={[
            { value: "push", label: "Push", test: (b) => b.channels.push },
            { value: "email", label: "Email", test: (b) => b.channels.email },
          ]}
          emptyTitle="Nothing sent yet"
          emptyBody="Notifications you send show here, with how many people each one reached."
        />
      </div>

      <Dialog open={Boolean(preset)} onClose={() => setPreset(null)} fullWidth maxWidth="md" fullScreen={phone} scroll="paper">
        <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          {preset?.title}
          <IconButton aria-label="Close" onClick={() => setPreset(null)} size="small">
            <X size={18} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {preset ? (
            <AnnouncementComposer
              key={preset.key}
              initialPeople={preset.people}
              initialAudience={preset.audience}
              initialEmail={preset.email}
              onSent={(note) => {
                showSuccess(note);
                setPreset(null);
                router.refresh();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
