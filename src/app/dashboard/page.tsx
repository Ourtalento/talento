import { Suspense } from "react";
import StudentOverviewPage from "../../views/dashboard/StudentOverviewPage";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <StudentOverviewPage />
    </Suspense>
  );
}
