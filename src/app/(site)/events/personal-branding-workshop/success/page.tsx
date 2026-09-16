import { Suspense } from "react";
import PersonalBrandingWorkshopSuccessPage from "../../../../../views/PersonalBrandingWorkshopSuccessPage";

export default function PersonalBrandingWorkshopSuccessRoute() {
  return (
    <Suspense fallback={null}>
      <PersonalBrandingWorkshopSuccessPage />
    </Suspense>
  );
}
