import StudentShell from "../../components/portal/StudentShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StudentShell>{children}</StudentShell>;
}
