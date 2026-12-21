"use client";

import { LogOut, Power, User } from "lucide-react";
import { useState } from "react";
import { AdminHeader, StatGrid } from "./AdminHeader";
import { ConfirmDialog, DataTable, StatusChip, When, useAdminApi, type Column } from "./AdminKit";
import { PersonCell, StatusOf } from "./PeopleManager";
import type { AdminPerson, LiveSession } from "../../lib/admin-people";

const PEOPLE = "/silencekeepsitgoingtalentoprecious/dashboard/people";

/** Who is using the website or app right now, and every app sign-in that still works. */
export function SessionsManager({ active, sessions }: { active: AdminPerson[]; sessions: LiveSession[] }) {
  const call = useAdminApi();
  const [ending, setEnding] = useState<LiveSession | null>(null);
  const [signingOut, setSigningOut] = useState<{ id: string; name: string } | null>(null);
  const online = active.filter((p) => p.online);

  const activeColumns: Column<AdminPerson>[] = [
    { key: "person", label: "Person", render: (p) => <PersonCell person={p} /> },
    { key: "plan", label: "Plan", render: (p) => (p.paid ? <StatusChip label="Growth Circle" tone="gold" /> : <StatusChip label="Free" />), hideOnMobile: true },
    { key: "status", label: "Status", render: (p) => <StatusOf person={p} /> },
    { key: "seen", label: "Last seen", render: (p) => <When iso={p.lastSeenAt} /> },
  ];

  const sessionColumns: Column<LiveSession>[] = [
    {
      key: "person",
      label: "Person",
      render: (s) => <PersonCell person={{ name: s.name, email: s.email, imageUrl: "", online: s.online, username: "" }} />,
    },
    { key: "device", label: "Phone", render: (s) => s.device },
    { key: "role", label: "Role", render: (s) => s.roleLabel, hideOnMobile: true },
    { key: "used", label: "Last used", render: (s) => <When iso={s.lastRefreshAt} /> },
    { key: "expires", label: "Ends", render: (s) => <When iso={s.expiresAt} />, hideOnMobile: true },
  ];

  return (
    <div className="space-y-8">
      <AdminHeader
        crumb={{ label: "People", href: PEOPLE }}
        title="Signed in now"
        description="Who is using the website or the app, and every app sign-in that still works. You can end any of them; the person is asked to sign in again."
      />
      <StatGrid
        stats={[
          { label: "Online now", value: online.length, tone: "good", hint: "Seen in the last 5 minutes" },
          { label: "Active in the last hour", value: active.length },
          { label: "App sign-ins", value: sessions.length },
          { label: "People signed in to the app", value: new Set(sessions.map((s) => s.userId)).size },
        ]}
      />

      <section className="space-y-3">
        <h2 className="text-base font-medium text-bone">Active in the last hour</h2>
        <DataTable
          rows={active}
          columns={activeColumns}
          rowKey={(p) => p.id}
          searchText={(p) => `${p.name} ${p.email} ${p.username}`}
          searchPlaceholder="Search people"
          filters={[{ value: "online", label: "Online now", test: (p) => p.online }]}
          emptyTitle="Nobody right now"
          emptyBody="People show here as soon as they open the website or the app."
          actions={(p) => [
            { label: "Open in Users", icon: <User size={16} />, href: `${PEOPLE}?q=${encodeURIComponent(p.email)}` },
            { label: "Sign out everywhere", icon: <LogOut size={16} />, danger: true, onClick: () => setSigningOut({ id: p.id, name: p.name }) },
          ]}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-medium text-bone">App sign-ins</h2>
        <p className="text-sm text-ash">
          Website sign-ins aren’t stored one by one, so they don’t show here. “Sign out everywhere” ends those too.
        </p>
        <DataTable
          rows={sessions}
          columns={sessionColumns}
          rowKey={(s) => s.id}
          searchText={(s) => `${s.name} ${s.email} ${s.device}`}
          searchPlaceholder="Search sign-ins"
          emptyTitle="No app sign-ins"
          emptyBody="When someone signs in to the app, their phone shows here."
          actions={(s) => [
            { label: "End this sign-in", icon: <Power size={16} />, danger: true, onClick: () => setEnding(s) },
            { label: "Sign out everywhere", icon: <LogOut size={16} />, onClick: () => setSigningOut({ id: s.userId, name: s.name }) },
          ]}
        />
      </section>

      <ConfirmDialog
        open={Boolean(ending)}
        title="End this sign-in?"
        body={`${ending?.name ?? ""} on ${ending?.device ?? "this phone"} is signed out within 15 minutes and asked to sign in again.`}
        confirmLabel="End sign-in"
        onClose={() => setEnding(null)}
        onConfirm={async () => {
          await call(`/api/admin/sessions/${ending!.id}`, "DELETE", undefined, "Sign-in ended.");
        }}
      />
      <ConfirmDialog
        open={Boolean(signingOut)}
        title={`Sign ${signingOut?.name ?? ""} out everywhere?`}
        body="Every website and app sign-in ends. They can sign in again straight away."
        confirmLabel="Sign out everywhere"
        onClose={() => setSigningOut(null)}
        onConfirm={async () => {
          await call(`/api/admin/people/${signingOut!.id}`, "PATCH", { action: "sign_out" }, "Signed out everywhere.");
        }}
      />
    </div>
  );
}
