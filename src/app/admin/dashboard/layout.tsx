import AdminShell from "../../../components/portal/AdminShell";
import PortalLayoutFrame from "../../../components/portal/PortalLayoutFrame";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalLayoutFrame footerVariant="admin">
      <AdminShell>{children}</AdminShell>
    </PortalLayoutFrame>
  );
}
