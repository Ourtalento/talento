import { redirect } from "next/navigation";
import DashboardShell, { type ShellNavSection } from "../../../components/portal/DashboardShell";
import { getCurrentUserDocument } from "../../../lib/server-auth";

const BASE = "/silencekeepsitgoingtalentoprecious/dashboard";

const SECTIONS: ShellNavSection[] = [
  { items: [{ href: BASE, label: "Overview", icon: "overview" }] },
  {
    title: "Consulting",
    items: [
      { href: "/coach", label: "Client pipeline", icon: "pipeline" },
      { href: "/coach/team", label: "Coaching team", icon: "users" },
      { href: "/coach/circle", label: "Growth Circle", icon: "circle" },
    ],
  },
  {
    title: "Community",
    items: [
      { href: `${BASE}/users`, label: "Users", icon: "users" },
      { href: `${BASE}/onboarding`, label: "Core applications", icon: "checkin" },
      { href: `${BASE}/lessons`, label: "Lessons", icon: "book" },
      { href: `${BASE}/growth-emails`, label: "Growth emails", icon: "mail" },
    ],
  },
  {
    title: "Events",
    items: [
      { href: `${BASE}/event-tickets`, label: "Event tickets", icon: "ticket" },
      { href: `${BASE}/event-registrations`, label: "Legacy registrations", icon: "calendar" },
    ],
  },
  { title: "Settings", items: [{ href: `${BASE}/admin-manager`, label: "Admin manager", icon: "shield" }] },
];

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUserDocument();
  if (!user || user.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");

  return (
    <DashboardShell
      area="Admin"
      homeHref={BASE}
      sections={SECTIONS}
      logoutRedirect="/silencekeepsitgoingtalentoprecious/login"
      user={{
        name: `${user.firstName} ${user.lastName}`.trim(),
        subtitle: user.email,
        imageUrl: user.profileImageUrl || undefined,
      }}
    >
      {children}
    </DashboardShell>
  );
}
