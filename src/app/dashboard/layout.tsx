import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MembershipBanner } from "../../components/circle/MembershipBanner";
import DashboardShell, { type ShellNavSection } from "../../components/portal/DashboardShell";
import { getCircleAccess } from "../../lib/circle";
import { canAccessBookCall, hasCompletedRequiredOnboarding, requiresCoreOnboarding } from "../../lib/programs";
import { getCurrentUserDocument } from "../../lib/server-auth";
import { Engagement } from "../../models/Engagement";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Client dashboard. The nav shows the consulting area, the community area, or both. */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUserDocument();
  if (!user) redirect("/login?next=/dashboard");

  const hasEngagements = await Engagement.exists({
    userId: user._id,
    status: { $ne: "awaiting_payment" },
  });
  const consulting = user.track === "consulting" || Boolean(hasEngagements);
  const community = user.track !== "consulting" || Boolean(user.paymentStatus);
  const communityLocked = requiresCoreOnboarding(user) && !hasCompletedRequiredOnboarding(user);
  const circle = await getCircleAccess(user);

  const sections: ShellNavSection[] = [
    { items: [{ href: "/dashboard", label: "Overview", icon: "overview" }] },
  ];

  if (consulting) {
    sections.push({
      title: "Your programme",
      items: [
        { href: "/dashboard/programme", label: "Programme", icon: "route" },
        { href: "/dashboard/sessions", label: "Sessions", icon: "sessions" },
        { href: "/dashboard/vault", label: "Brand Vault", icon: "archive" },
        { href: "/dashboard/check-ins", label: "Check-ins", icon: "checkin" },
        { href: "/dashboard/billing", label: "Billing", icon: "billing" },
      ],
    });
  }

  sections.push({
    title: "Growth Circle",
    items: [
      { href: "/dashboard/circle", label: "Community feed", icon: "circle", exact: true },
      { href: "/dashboard/circle/sessions", label: "Live sessions", icon: "live" },
      { href: "/dashboard/circle/membership", label: "Membership", icon: "billing" },
    ],
  });

  if (community && !communityLocked) {
    sections.push({
      title: "Community",
      items: [
        { href: "/dashboard/lessons", label: "Lessons", icon: "folder" },
        { href: "/dashboard/resources", label: "Resources", icon: "grid" },
        { href: "/dashboard/live-classes", label: "Live classes", icon: "calendar" },
        { href: "/dashboard/starred-lessons", label: "Starred", icon: "star" },
        ...(canAccessBookCall(user)
          ? [{ href: "/api/student/book-call", label: "Book a call", icon: "phone" as const, external: true }]
          : []),
      ],
    });
  }

  sections.push({
    title: "Account",
    items: [{ href: "/dashboard/account-settings", label: "Settings", icon: "settings" }],
  });

  return (
    <DashboardShell
      area="Client"
      homeHref="/dashboard"
      sections={sections}
      user={{
        name: `${user.firstName} ${user.lastName}`.trim(),
        subtitle: user.email,
        imageUrl: user.profileImageUrl || undefined,
      }}
    >
      {!circle.hasAccess && !communityLocked ? <MembershipBanner ended={Boolean(circle.accessEndsAt)} /> : null}
      {children}
    </DashboardShell>
  );
}
