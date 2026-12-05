import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUserDocument } from "../../lib/server-auth";
import StudentOverviewPage from "../../views/dashboard/StudentOverviewPage";

export default async function Page() {
  // Consulting-only clients have no membership dashboard yet; send them to
  // their programme. Members who also bought an offer keep this dashboard.
  const user = await getCurrentUserDocument();
  if (user?.track === "consulting" && !user.paymentStatus) {
    redirect("/my-programme");
  }

  return (
    <Suspense fallback={null}>
      <StudentOverviewPage />
    </Suspense>
  );
}
