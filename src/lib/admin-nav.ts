import type { ShellNavSection } from "../components/portal/DashboardShell";

/** Where the admin-only pages live. */
export const ADMIN_BASE = "/silencekeepsitgoingtalentoprecious/dashboard";

/**
 * The admin console's menu. Admins see the same menu on admin pages and on
 * the coach portal pages they share with the lead coach, so every tool is in
 * one place.
 */
export function adminNav(): ShellNavSection[] {
  return [
    {
      items: [
        { href: ADMIN_BASE, label: "Overview", icon: "overview", exact: true },
        { href: "/coach", label: "Client pipeline", icon: "pipeline", exact: true },
      ],
    },
    {
      title: "People",
      items: [
        { href: `${ADMIN_BASE}/people`, label: "Users", icon: "users" },
        { href: `${ADMIN_BASE}/sessions`, label: "Signed in now", icon: "devices" },
        { href: `${ADMIN_BASE}/admin-manager`, label: "Admins", icon: "shield" },
        { href: "/coach/team", label: "Team", icon: "users" },
      ],
    },
    {
      title: "Community",
      items: [
        { href: "/coach/community", label: "Communities", icon: "chat" },
        { href: "/coach/pods", label: "Pods", icon: "boxes" },
        { href: "/coach/reports", label: "Reports", icon: "flag" },
        { href: "/coach/brand-doctor", label: "Brand Doctor", icon: "checkin" },
        { href: "/coach/circle", label: "Growth Circle feed", icon: "circle", exact: true },
        { href: "/coach/circle/sessions", label: "Live sessions", icon: "live" },
      ],
    },
    {
      title: "App",
      items: [
        { href: "/coach/notifications", label: "Notifications", icon: "bell" },
        { href: "/coach/support", label: "Support inbox", icon: "chat" },
        { href: "/coach/popups", label: "App pop-ups", icon: "bell" },
        { href: "/coach/stickers", label: "Chat stickers", icon: "star" },
        { href: "/coach/bookings", label: "Bookings", icon: "calendar" },
        { href: "/coach/library", label: "Library", icon: "book" },
        { href: "/coach/members", label: "Goals and tasks", icon: "list" },
        { href: "/coach/proofs", label: "Proof review", icon: "checkin" },
        { href: "/coach/mentors", label: "Mentors and calls", icon: "sessions" },
        { href: "/coach/points", label: "Points", icon: "star" },
        { href: "/coach/leaderboard", label: "Leaderboard", icon: "chart" },
      ],
    },
    {
      title: "Sales",
      items: [
        { href: "/coach/store", label: "Store and orders", icon: "billing" },
        { href: "/coach/events", label: "Events", icon: "ticket" },
        { href: "/coach/payments", label: "Manual payments", icon: "billing" },
        { href: `${ADMIN_BASE}/event-tickets`, label: "Event tickets", icon: "ticket" },
        { href: `${ADMIN_BASE}/event-registrations`, label: "Old registrations", icon: "archive" },
      ],
    },
    {
      title: "Programme",
      items: [
        { href: `${ADMIN_BASE}/users`, label: "Website students", icon: "cap" },
        { href: `${ADMIN_BASE}/lessons`, label: "Lessons", icon: "book" },
        { href: `${ADMIN_BASE}/onboarding`, label: "Core applications", icon: "checkin" },
        { href: `${ADMIN_BASE}/growth-emails`, label: "Growth emails", icon: "mail" },
      ],
    },
    {
      title: "Security",
      items: [
        { href: `${ADMIN_BASE}/security`, label: "Security", icon: "lock" },
        { href: `${ADMIN_BASE}/audit`, label: "Audit log", icon: "activity" },
        { href: "/coach/analytics", label: "Analytics", icon: "chart" },
      ],
    },
  ];
}
