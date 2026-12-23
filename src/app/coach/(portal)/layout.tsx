import type { Metadata } from "next";
import { redirect } from "next/navigation";
import DashboardShell, { type ShellNavSection } from "../../../components/portal/DashboardShell";
import { ADMIN_BASE, adminNav } from "../../../lib/admin-nav";
import { isLeadOrAdmin } from "../../../lib/coaching";
import { canUsePortal, portalHome, ROLE_LABELS, type StaffRole } from "../../../lib/staff";
import { getCurrentUserDocument } from "../../../lib/server-auth";

export const metadata: Metadata = {
  title: { default: "Team portal", template: "%s | Ourtalento team" },
  robots: { index: false },
};

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUserDocument();
  if (!user || !canUsePortal(user)) redirect("/coach/login?ended=1");
  const lead = isLeadOrAdmin(user);

  // Mentors and community managers get a small portal of their own.
  const roleSections: Partial<Record<string, ShellNavSection[]>> = {
    mentor: [
      {
        items: [
          { href: "/coach/calls", label: "My calls", icon: "sessions" },
          { href: "/coach/my-profile", label: "My mentor profile", icon: "users" },
        ],
      },
    ],
    manager: [
      {
        items: [
          { href: "/coach/my-communities", label: "My communities", icon: "chat" },
          { href: "/coach/my-communities/reports", label: "Reports", icon: "flag" },
        ],
      },
    ],
    support: [{ items: [{ href: "/coach/support", label: "Support inbox", icon: "chat" }] }],
  };

  const coachSections: ShellNavSection[] = [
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
              { href: "/coach/brand-doctor", label: "Brand Doctor", icon: "checkin" as const },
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
              { href: "/coach/support", label: "Support inbox", icon: "chat" as const },
              { href: "/coach/popups", label: "App pop-ups", icon: "bell" as const },
              { href: "/coach/analytics", label: "Analytics", icon: "chart" as const },
              { href: "/coach/points", label: "Points", icon: "star" as const },
              { href: "/coach/payments", label: "Manual payments", icon: "billing" as const },
              { href: "/coach/team", label: "Team", icon: "users" as const },
            ],
          },
        ]
      : []),
  ];

  return (
    <DashboardShell
      area={user.role === "admin" ? "Admin" : ROLE_LABELS[user.role as StaffRole]}
      homeHref={user.role === "admin" ? ADMIN_BASE : portalHome(user.role)}
      sections={user.role === "admin" ? adminNav() : (roleSections[user.role] ?? coachSections)}
      logoutRedirect="/coach/login"
      user={{
        name: `${user.firstName} ${user.lastName}`.trim(),
        subtitle: user.isLeadCoach ? "Lead coach" : ROLE_LABELS[user.role as StaffRole] ?? "Coach",
        imageUrl: user.profileImageUrl || undefined,
      }}
    >
      {children}
    </DashboardShell>
  );
}
