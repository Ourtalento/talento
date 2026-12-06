import type { Metadata } from "next";
import { Suspense } from "react";
import { getClientDashboard, isConsultingClient } from "../../lib/client-dashboard";
import ClientOverview from "../../views/dashboard/ClientOverview";
import StudentOverviewPage from "../../views/dashboard/StudentOverviewPage";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Page() {
  const data = await getClientDashboard();

  // Consulting clients get the programme overview; community members keep
  // their membership overview.
  if (isConsultingClient(data)) return <ClientOverview data={data} />;

  return (
    <Suspense fallback={null}>
      <StudentOverviewPage />
    </Suspense>
  );
}
