"use client";

import { Button, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton } from "@mui/material";
import { Ban, Bell, Eye, LogOut, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { send } from "../coach/form-kit";
import { showError } from "../../lib/toast";
import { AdminHeader, StatGrid } from "./AdminHeader";
import { Avatar, ConfirmDialog, DataTable, Pager, StatusChip, UrlFilters, When, useAdminApi, type Column } from "./AdminKit";
import type { AdminPerson, PersonDetail } from "../../lib/admin-people";

export function PersonCell({ person }: { person: Pick<AdminPerson, "name" | "email" | "imageUrl" | "online" | "username"> }) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative">
        <Avatar name={person.name} imageUrl={person.imageUrl} size={34} />
        {person.online ? <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-400 ring-2 ring-[#121212]" title="Online now" /> : null}
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium text-bone">{person.name}</p>
        <p className="truncate text-xs text-ash">
          {person.email}
          {person.username ? ` · @${person.username}` : ""}
        </p>
      </div>
    </div>
  );
}

export function StatusOf({ person }: { person: Pick<AdminPerson, "status" | "online"> }) {
  if (person.status === "suspended") return <StatusChip label="Suspended" tone="red" dot />;
  if (person.status === "deleted") return <StatusChip label="Deleted" />;
  return person.online ? <StatusChip label="Online" tone="green" dot /> : <StatusChip label="Active" />;
}

/** The person drawer: their sign-ins, phones and recent history. */
function PersonDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const call = useAdminApi();
  const [detail, setDetail] = useState<PersonDetail | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let live = true;
    send(`/api/admin/people/${id}`, "GET")
      .then((data: PersonDetail) => {
        if (live) {
          setDetail(data);
          setLoadedFor(id);
        }
      })
      .catch((error: Error) => showError(error.message));
    return () => {
      live = false;
    };
  }, [id]);

  const ready = detail && loadedFor === id;
  return (
    <Dialog open={Boolean(id)} onClose={onClose} fullWidth maxWidth="sm" scroll="paper">
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        {ready ? <PersonCell person={detail.person} /> : "Loading…"}
        <IconButton aria-label="Close" size="small" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {!ready ? (
          <div className="grid place-items-center py-10">
            <CircularProgress size={24} />
          </div>
        ) : (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap gap-2">
              <StatusChip label={detail.person.roleLabel} tone={detail.person.role === "admin" ? "red" : detail.person.role === "coach" ? "blue" : "neutral"} />
              {detail.person.paid ? <StatusChip label="Growth Circle" tone="gold" /> : <StatusChip label="Free" />}
              <StatusOf person={detail.person} />
              {!detail.person.emailVerified ? <StatusChip label="Email not confirmed" tone="red" /> : null}
            </div>
            {detail.person.status === "suspended" && detail.person.suspendedReason ? (
              <p className="rounded-xl bg-red-500/10 px-3 py-2 text-red-200">Suspended: {detail.person.suspendedReason}</p>
            ) : null}
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-ash">Last seen</dt>
                <dd className="text-bone">
                  <When iso={detail.person.lastSeenAt} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ash">Joined</dt>
                <dd className="text-bone">
                  <When iso={detail.person.joinedAt} relative={false} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ash">Community</dt>
                <dd className="text-bone">{detail.person.community || "None yet"}</dd>
              </div>
              <div>
                <dt className="text-xs text-ash">Phones for push</dt>
                <dd className="text-bone">{detail.phones.length ? detail.phones.map((p) => p.platform).join(", ") : "None"}</dd>
              </div>
            </dl>

            <section className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-ash">App sign-ins ({detail.sessions.length})</h3>
              {detail.sessions.length ? (
                <ul className="divide-y divide-white/10 rounded-xl ring-1 ring-white/10">
                  {detail.sessions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span>
                        <span className="block text-bone">{s.device}</span>
                        <span className="block text-xs text-ash">
                          Last used <When iso={s.lastRefreshAt} />
                        </span>
                      </span>
                      <Button
                        size="small"
                        color="error"
                        onClick={async () => {
                          try {
                            await call(`/api/admin/sessions/${s.id}`, "DELETE", undefined, "Signed out on that phone.");
                            setDetail({ ...detail, sessions: detail.sessions.filter((x) => x.id !== s.id) });
                          } catch (error) {
                            showError((error as Error).message);
                          }
                        }}
                      >
                        End
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ash">Not signed in to the app.</p>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-ash">Recent history</h3>
              {detail.history.length ? (
                <ul className="space-y-2">
                  {detail.history.map((h) => (
                    <li key={h.id} className="flex gap-3">
                      <span
                        className={`mt-1.5 size-1.5 shrink-0 rounded-full ${h.severity === "critical" ? "bg-red-400" : h.severity === "warning" ? "bg-amber-400" : "bg-white/30"}`}
                      />
                      <span className="min-w-0">
                        <span className="block text-bone">{h.summary}</span>
                        <span className="block text-xs text-ash">
                          <When iso={h.at} />
                          {h.ip ? ` · ${h.ip}` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ash">Nothing logged yet.</p>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function PeopleManager({
  people,
  total,
  page,
  pages,
  stats,
  meId,
}: {
  people: AdminPerson[];
  total: number;
  page: number;
  pages: number;
  stats: { total: number; online: number; activeToday: number; newThisWeek: number; suspended: number };
  meId: string;
}) {
  const call = useAdminApi();
  const [viewing, setViewing] = useState<string | null>(null);
  const [suspending, setSuspending] = useState<AdminPerson | null>(null);
  const [signingOut, setSigningOut] = useState<AdminPerson | null>(null);
  const [restoring, setRestoring] = useState<AdminPerson | null>(null);
  const [deleting, setDeleting] = useState<AdminPerson | null>(null);

  const columns: Column<AdminPerson>[] = [
    { key: "person", label: "Person", render: (p) => <PersonCell person={p} /> },
    {
      key: "role",
      label: "Role",
      render: (p) => <StatusChip label={p.roleLabel} tone={p.role === "admin" ? "red" : p.role === "coach" ? "blue" : "neutral"} />,
      hideOnMobile: true,
    },
    { key: "plan", label: "Plan", render: (p) => (p.paid ? <StatusChip label="Growth Circle" tone="gold" /> : <StatusChip label="Free" />) },
    { key: "status", label: "Status", render: (p) => <StatusOf person={p} /> },
    { key: "seen", label: "Last seen", render: (p) => <When iso={p.lastSeenAt} />, hideOnMobile: true },
    { key: "joined", label: "Joined", render: (p) => <When iso={p.joinedAt} />, hideOnMobile: true },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        crumb={{ label: "People", href: "/silencekeepsitgoingtalentoprecious/dashboard/people" }}
        title="Users"
        description="Everyone with an account: members, coaches and admins. Open someone to see their sign-ins and history, or use ⋯ to notify, sign out, suspend or delete."
      />
      <StatGrid
        stats={[
          { label: "Accounts", value: stats.total },
          { label: "Online now", value: stats.online, tone: "good", href: "?status=online" },
          { label: "Active in 24 h", value: stats.activeToday },
          { label: "New this week", value: stats.newThisWeek },
          { label: "Suspended", value: stats.suspended, tone: stats.suspended ? "bad" : "default", href: "?status=suspended" },
        ]}
      />

      <UrlFilters
        searchPlaceholder="Search by name, email or @handle"
        selects={[
          { param: "role", label: "Role", options: [{ value: "member", label: "Members" }, { value: "coach", label: "Coaches" }, { value: "mentor", label: "Mentors" }, { value: "manager", label: "Community managers" }, { value: "support", label: "Customer support" }, { value: "admin", label: "Admins" }] },
          { param: "plan", label: "Plan", options: [{ value: "paid", label: "Growth Circle" }, { value: "free", label: "Free" }] },
          {
            param: "status",
            label: "Status",
            options: [
              { value: "online", label: "Online now" },
              { value: "suspended", label: "Suspended" },
              { value: "deleted", label: "Deleted" },
            ],
          },
        ]}
      />

      <div className="space-y-1">
        <DataTable
          rows={people}
          columns={columns}
          rowKey={(p) => p.id}
          pageSize={1000}
          onRowClick={(p) => setViewing(p.id)}
          emptyTitle="Nobody matches"
          emptyBody="Try another search or filter."
          actions={(p) => {
            const self = p.id === meId;
            const gone = p.status === "deleted";
            return [
              { label: "View details", icon: <Eye size={16} />, onClick: () => setViewing(p.id) },
              { label: "Send a notification", icon: <Bell size={16} />, href: `/coach/notifications?to=${p.id}`, disabled: gone },
              { label: "Sign out everywhere", icon: <LogOut size={16} />, onClick: () => setSigningOut(p), disabled: gone, divider: true },
              p.status === "suspended"
                ? {
                    label: "Lift suspension",
                    icon: <ShieldCheck size={16} />,
                    onClick: () => setRestoring(p),
                  }
                : { label: "Suspend", icon: <Ban size={16} />, danger: true, onClick: () => setSuspending(p), disabled: self || gone || p.role === "admin" },
              { label: "Delete account", icon: <Trash2 size={16} />, danger: true, onClick: () => setDeleting(p), disabled: self || gone || p.role === "admin" },
            ];
          }}
        />
        <Pager page={page} pages={pages} total={total} noun={total === 1 ? "person" : "people"} />
      </div>

      <PersonDialog id={viewing} onClose={() => setViewing(null)} />

      <ConfirmDialog
        open={Boolean(suspending)}
        title={`Suspend ${suspending?.name ?? ""}?`}
        body="They’re signed out everywhere straight away and can’t sign in to the website or the app until you lift it. Their phones stop getting pushes."
        confirmLabel="Suspend"
        reasonLabel="Reason (kept in the audit log)"
        passkey
        onClose={() => setSuspending(null)}
        onConfirm={async ({ reason, passkey }) => {
          await call(`/api/admin/people/${suspending!.id}`, "PATCH", { action: "suspend", reason, passkey }, "Suspended.");
        }}
      />
      <ConfirmDialog
        open={Boolean(restoring)}
        title={`Lift ${restoring?.name ?? ""}’s suspension?`}
        body="They can sign in to the website and the app again straight away."
        confirmLabel="Lift suspension"
        danger={false}
        passkey
        onClose={() => setRestoring(null)}
        onConfirm={async ({ passkey }) => {
          await call(`/api/admin/people/${restoring!.id}`, "PATCH", { action: "restore", passkey }, `${restoring!.name} can sign in again.`);
        }}
      />
      <ConfirmDialog
        open={Boolean(signingOut)}
        title={`Sign ${signingOut?.name ?? ""} out everywhere?`}
        body="Every website and app sign-in ends. They can sign in again straight away, for example after a password change."
        confirmLabel="Sign out everywhere"
        danger={false}
        onClose={() => setSigningOut(null)}
        onConfirm={async () => {
          await call(`/api/admin/people/${signingOut!.id}`, "PATCH", { action: "sign_out" }, "Signed out everywhere.");
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name ?? ""}’s account?`}
        body="Their details, sign-ins and phones are removed and their membership ends, the same as deleting from the app. Group messages stay as “Deleted member”. This can’t be undone."
        confirmLabel="Delete account"
        passkey
        onClose={() => setDeleting(null)}
        onConfirm={async ({ passkey }) => {
          await call(`/api/admin/people/${deleting!.id}`, "DELETE", { passkey }, "Account deleted.");
        }}
      />
    </div>
  );
}
