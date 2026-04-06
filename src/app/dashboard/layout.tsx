import PortalLayoutFrame from "../../components/portal/PortalLayoutFrame";
import StudentShell from "../../components/portal/StudentShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalLayoutFrame footerVariant="student">
      <StudentShell>{children}</StudentShell>
    </PortalLayoutFrame>
  );
}
