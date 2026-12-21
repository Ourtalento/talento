import type { Metadata } from "next";
import { redirect } from "next/navigation";
import DashboardShell, { type ShellNavSection } from "../../../components/portal/DashboardShell";
import { ADMIN_BASE, adminNav } from "../../../lib/admin-nav";
import { isActiveCoach, isLeadOrAdmin } from "../../../lib/coaching";
import { getCurrentUserDocument } from "../../../lib/server-auth";

export const metadata: Metadata = {
  title: { default: "Coach portal", template: "%s | Ourtalento coach" },
  robots: { index: false },
};

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUserDocument();
  if (!user || !isActiveCoach(user)) redirect("/coach/login?ended=1");
  const lead = isLeadOrAdmin(user);

  const sections: ShellNavSection[] = [
    { items: [{ href: "/coach", label: "Pipeline", icon: "pipeline" }] },
    {
      title: "App",
      items: [
        { href: "/coach/members", label: "Goals and tasks", icon: "list" },
        { href: "/coach/proofs", label: "Proof review", icon: "checkin" },
        { href: "/coach/mentors", label: "Mentors and calls", icon: "sessions" },
        ...(lead
          ? [
              { href: "/coach/community", label: "Communities", icon: "chat" as const },
              { href: "/coach/pods", label: "Pods", icon: "boxes" as const },
              { href: "/coach/bookings", label: "Bookings", icon: "calendar" as const },
              { href: "/coach/reports", label: "Reports", icon: "flag" as const },
            ]
          : []),
      ],
    },
    ...(lead
      ? [
          {
            title: "Catalogue",
            items: [
              { href: "/coach/events", label: "Events and tickets", icon: "ticket" as const },
              { href: "/coach/library", label: "Library", icon: "book" as const },
              { href: "/coach/store", label: "Store and orders", icon: "billing" as const },
            ],
          },
        ]
      : []),
    {
      title: "Growth Circle",
      items: [
        { href: "/coach/circle", label: "Community feed", icon: "circle", exact: true },
        { href: "/coach/circle/sessions", label: "Live sessions", icon: "live" },
      ],
    },
    ...(lead
      ? [
          {
            title: "Manage",
            items: [
              { href: "/coach/notifications", label: "Notifications", icon: "bell" as const },
              { href: "/coach/analytics", label: "Analytics", icon: "chart" as const },
              { href: "/coach/points", label: "Points", icon: "star" as const },
              { href: "/coach/payments", label: "Manual payments", icon: "billing" as const },
              { href: "/coach/team", label: "Coaching team", icon: "users" as const },
            ],
          },
        ]
      : []),
  ];

  return (
    <DashboardShell
      area={user.role === "admin" ? "Admin" : "Coach"}
      homeHref={user.role === "admin" ? ADMIN_BASE : "/coach"}
      sections={user.role === "admin" ? adminNav() : sections}
      logoutRedirect="/coach/login"
      user={{
        name: `${user.firstName} ${user.lastName}`.trim(),
        subtitle: user.role === "admin" ? "Admin" : user.isLeadCoach ? "Lead coach" : "Coach",
        imageUrl: user.profileImageUrl || undefined,
      }}
    >
      {children}
    </DashboardShell>
  );
}
