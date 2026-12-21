import { redirect } from "next/navigation";
import DashboardShell from "../../../components/portal/DashboardShell";
import { ADMIN_BASE, adminNav } from "../../../lib/admin-nav";
import { getCurrentUserDocument } from "../../../lib/server-auth";

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUserDocument();
  if (!user || user.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");

  return (
    <DashboardShell
      area="Admin"
      homeHref={ADMIN_BASE}
      sections={adminNav()}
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
